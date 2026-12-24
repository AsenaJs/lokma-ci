#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>

/// The part of Node-API that this addon uses, as its documentation gives it. So no header has to be fetched.
typedef struct env_ *Env;
typedef struct value_ *Value;
typedef struct info_ *Info;
typedef struct ref_ *Ref;
typedef struct deferred_ *Deferred;
typedef struct work_ *Work;
typedef Value (*Callback)(Env, Info);
typedef void (*Finalize)(Env, void *, void *);

extern int napi_create_function(Env, const char *, size_t, Callback, void *, Value *);
extern int napi_set_named_property(Env, Value, const char *, Value);
extern int napi_get_cb_info(Env, Info, size_t *, Value *, Value *, void **);
extern int napi_get_value_double(Env, Value, double *);
extern int napi_create_double(Env, double, Value *);
extern int napi_get_value_string_utf8(Env, Value, char *, size_t, size_t *);
extern int napi_create_string_utf8(Env, const char *, size_t, Value *);
extern int napi_throw_type_error(Env, const char *, const char *);
extern int napi_get_undefined(Env, Value *);
extern int napi_call_function(Env, Value, Value, size_t, const Value *, Value *);
extern int napi_get_buffer_info(Env, Value, void **, size_t *);
extern int napi_wrap(Env, Value, void *, Finalize, void *, Ref *);
extern int napi_unwrap(Env, Value, void **);
extern int napi_define_class(Env, const char *, size_t, Callback, void *, size_t, const void *, Value *);
extern int napi_create_promise(Env, Deferred *, Value *);
extern int napi_resolve_deferred(Env, Deferred, Value);
extern int napi_create_async_work(Env, Value, Value, void (*)(Env, void *), void (*)(Env, int, void *), void *, Work *);
extern int napi_queue_async_work(Env, Work);
extern int napi_delete_async_work(Env, Work);

static Value add(Env env, Info info)
{
    size_t count = 2;
    Value given[2], result;
    double a, b;
    napi_get_cb_info(env, info, &count, given, NULL, NULL);
    if (count < 2 || napi_get_value_double(env, given[0], &a) || napi_get_value_double(env, given[1], &b)) {
        napi_throw_type_error(env, "EXAM", "two numbers are needed");
        return NULL;
    }
    napi_create_double(env, a + b, &result);
    return result;
}

static Value twice(Env env, Info info)
{
    size_t count = 2, length;
    Value given[2], self, text, result = NULL;
    char bytes[64];
    napi_get_cb_info(env, info, &count, given, NULL, NULL);
    napi_get_value_string_utf8(env, given[0], bytes, sizeof(bytes), &length);
    napi_create_string_utf8(env, bytes, length, &text);
    napi_get_undefined(env, &self);
    if (napi_call_function(env, self, given[1], 1, &text, &result))
        return NULL;
    napi_call_function(env, self, given[1], 1, &result, &result);
    return result;
}

static Value sum(Env env, Info info)
{
    size_t count = 1, length;
    Value given, result;
    uint8_t *bytes;
    double all = 0;
    napi_get_cb_info(env, info, &count, &given, NULL, NULL);
    napi_get_buffer_info(env, given, (void **)&bytes, &length);
    for (size_t i = 0; i < length; i++)
        all += bytes[i];
    napi_create_double(env, all, &result);
    return result;
}

typedef struct {
    double n, answer;
    Deferred deferred;
    Work work;
} Job;

static void job_run(Env env, void *data)
{
    Job *job = data;
    (void)env;
    for (double i = 1; i <= job->n; i++)
        job->answer += i;
}

static void job_end(Env env, int status, void *data)
{
    Job *job = data;
    Value answer;
    (void)status;
    napi_create_double(env, job->answer, &answer);
    napi_resolve_deferred(env, job->deferred, answer);
    napi_delete_async_work(env, job->work);
    free(job);
}

static Value later(Env env, Info info)
{
    size_t count = 1;
    Value given, promise, name;
    Job *job = calloc(1, sizeof(*job));
    napi_get_cb_info(env, info, &count, &given, NULL, NULL);
    napi_get_value_double(env, given, &job->n);
    napi_create_promise(env, &job->deferred, &promise);
    napi_create_string_utf8(env, "exam", 4, &name);
    napi_create_async_work(env, NULL, name, job_run, job_end, job, &job->work);
    napi_queue_async_work(env, job->work);
    return promise;
}

static void box_free(Env env, void *data, void *hint)
{
    (void)env;
    (void)hint;
    free(data);
}

static Value box_make(Env env, Info info)
{
    size_t count = 1;
    Value given, self;
    double *held = malloc(sizeof(*held));
    napi_get_cb_info(env, info, &count, &given, &self, NULL);
    napi_get_value_double(env, given, held);
    napi_wrap(env, self, held, box_free, NULL, NULL);
    return self;
}

static Value box_value(Env env, Info info)
{
    size_t count = 0;
    Value self, result;
    double *held;
    napi_get_cb_info(env, info, &count, NULL, &self, NULL);
    napi_unwrap(env, self, (void **)&held);
    napi_create_double(env, *held, &result);
    return result;
}

__attribute__((visibility("default"))) Value napi_register_module_v1(Env env, Value exports)
{
    static const struct {
        const char *name;
        Callback call;
    } functions[] = { { "add", add }, { "twice", twice }, { "sum", sum }, { "later", later }, { "boxValue", box_value } };
    Value made;
    for (size_t i = 0; i < sizeof(functions) / sizeof(*functions); i++) {
        napi_create_function(env, functions[i].name, (size_t)-1, functions[i].call, NULL, &made);
        napi_set_named_property(env, exports, functions[i].name, made);
    }
    napi_define_class(env, "Box", (size_t)-1, box_make, NULL, 0, NULL, &made);
    napi_set_named_property(env, exports, "Box", made);
    return exports;
}
