#include <stddef.h>
#include <stdint.h>

typedef struct napi_env__ *napi_env;
typedef struct napi_value__ *napi_value;
typedef struct napi_callback_info__ *napi_callback_info;
typedef napi_value (*napi_callback)(napi_env, napi_callback_info);

int napi_create_int32(napi_env, int32_t, napi_value *);
int napi_create_function(napi_env, const char *, size_t, napi_callback, void *, napi_value *);
int napi_set_named_property(napi_env, napi_value, const char *, napi_value);
int napi_throw_error(napi_env, const char *, const char *);

static napi_value answer(napi_env env, napi_callback_info info)
{
    napi_value out;
    (void)info;
    napi_create_int32(env, 42, &out);
    return out;
}

static napi_value fail(napi_env env, napi_callback_info info)
{
    (void)info;
    napi_throw_error(env, "E_ADDON", "from the addon");
    return NULL;
}

__attribute__((visibility("default"))) int32_t node_api_module_get_api_version_v1(void)
{
    return 8;
}

__attribute__((visibility("default"))) napi_value napi_register_module_v1(napi_env env, napi_value exports)
{
    napi_value fn;
    napi_create_function(env, "answer", (size_t)-1, answer, NULL, &fn);
    napi_set_named_property(env, exports, "answer", fn);
    napi_create_function(env, "fail", (size_t)-1, fail, NULL, &fn);
    napi_set_named_property(env, exports, "fail", fn);
    return exports;
}
