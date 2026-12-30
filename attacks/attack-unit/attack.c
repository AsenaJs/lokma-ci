#include "harness.h"

#include <time.h>
#ifdef __linux__
#include <sys/prctl.h>
#include <sys/wait.h>
#endif

void Bun__WTFStringImpl__destroy(LkStringImpl *impl)
{
    free(impl);
}







#include "arenas.h"

void __sanitizer_print_stack_trace(void);

#ifdef T2_SAYS_PLACES
/// How often a place that asks (`jask`) has known the answer itself: an attack on places that never answer proves nothing.
static __attribute__((destructor)) void says_places(void) { fprintf(stderr, "places answered %llu times\n", (unsigned long long)t2_place_hits); }
#endif

/// A build that is not optimized gets fewer, so that `run.sh --quick` stays quick.
#ifdef __OPTIMIZE__
enum { PROGRAMS = 150 };
#else
enum { PROGRAMS = 25 };
#endif
enum { NEVER = 0 };

/// Translates what is made from now on after so many calls.
static void translate_after(uint32_t calls)
{
    t2_enabled = calls != NEVER;
    t2_calls_before = calls == NEVER ? 1 : calls;
}

static void show_error(JSContext *realm)
{
    JSValue error = JS_GetException(realm);
    const char *text = JS_ToCString(realm, error);
    printf("     threw %s\n", text ? text : "?");
    JS_FreeCString(realm, text);
    JS_FreeValue(realm, error);
}

/// ENGINE_MEMORY: how many bytes the engine gets at most. It is far below the limit of the process, so a leak ends here and not there.
static size_t engine_memory;

/// `withMemory(bytes, work)`: calls `work` while the engine gets only so much more. The answer is what it gives, or the text "refused". With SETTLED=1 nothing is
/// limited, and only collections happen that a script asks for: what two builds see then does not depend on how much memory each of them uses.
static JSValue with_memory(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    if (getenv("SETTLED"))
        return JS_Call(realm, argv[1], JS_UNDEFINED, 0, NULL);
    int64_t bytes = 0;
    JS_ToInt64(realm, &bytes, argv[0]);
    JS_SetMemoryLimit(rt, rt->malloc_state.malloc_size + bytes);
    JSValue result = JS_Call(realm, argv[1], JS_UNDEFINED, 0, NULL);
    JS_SetMemoryLimit(rt, engine_memory);
    if (!JS_IsException(result))
        return result;
    JS_FreeValue(realm, JS_GetException(realm));
    return JS_NewString(realm, "refused");
}

static int polls_left, closings_left, closings_open, stops_seen, stops_in_closings;

/// `closing(n)` says that `return()` of an iterator has begun, `closing(0)` that it is over. With CLOSINGS=1 one of them is chosen for each
/// part, and the engine is stopped at the `n`th question from there.
static JSValue closing(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    int polls = 0;
    JS_ToInt32(realm, &polls, argv[0]);
    closings_open += polls ? 1 : -1;
    if (polls && closings_left > 0 && --closings_left == 0)
        polls_left = polls;
    return JS_UNDEFINED;
}

/// `nanoseconds()`: the processor time of this program, for the measurements of `elsewhere-frame.sh`.
static JSValue nanoseconds(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    struct timespec now;
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &now);
    return JS_NewFloat64(realm, now.tv_sec * 1e9 + now.tv_nsec);
}

/// `Bun.gc()`: a full collection.
static JSValue bun_gc(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    JS_RunGC(rt);
    return JS_UNDEFINED;
}

/// `evalScript(text)`: a script of its own in the same realm, so its `let` is a variable of all scripts.
static JSValue eval_script(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    size_t length;
    const char *text = JS_ToCStringLen(realm, &length, argv[0]);
    JSValue result = JS_Eval(realm, text, length, "script.js", JS_EVAL_TYPE_GLOBAL);
    JS_FreeCString(realm, text);
    return result;
}

static JSContext *other_realm;

/// `evalInRealm(text)`: a script in a second realm, which lives as long as that of the script.
static JSValue eval_in_realm(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    size_t length;
    const char *text = JS_ToCStringLen(realm, &length, argv[0]);
    if (!other_realm)
        other_realm = JS_NewContext(rt);
    JSValue result = JS_Eval(other_realm, text, length, "other.js", JS_EVAL_TYPE_GLOBAL);
    JS_FreeCString(realm, text);
    return result;
}

/// `borrowed(place, ...given)`, `borrowedNew(place, ...given)` and `borrowedNext(place)`: a caller in C that holds nothing. It calls what lies in
/// `place.f`, makes an object of it, or asks it for its next value, and a script can empty the place meanwhile.
static JSValue borrowed(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv, int magic)
{
    JSValue f = JS_GetPropertyStr(realm, argv[0], "f");
    if (!JS_IsObject(f))
        return JS_ThrowTypeError(realm, "nothing to call");
    JS_FreeValue(realm, f);
    if (magic == 1)
        return JS_CallConstructor(realm, f, argc - 1, argv + 1);
    if (magic == 0)
        return JS_Call(realm, f, JS_UNDEFINED, argc - 1, argv + 1);
    JSValue next = JS_GetPropertyStr(realm, f, "next");
    JSValue result = JS_Call(realm, next, f, argc - 1, argv + 1);
    JS_FreeValue(realm, next);
    return result;
}

/// A script is a module, so what it throws, and an `await` that never ends, are only in its promise. Both are a failure, unless the engine
/// was stopped on purpose.
static bool has_ended(JSContext *realm, JSValueConst ran)
{
    if (!JS_IsPromise(ran) || JS_PromiseState(realm, ran) == JS_PROMISE_FULFILLED)
        return true;
    JSValue reason = JS_PromiseResult(realm, ran);
    const char *text = JS_PromiseState(realm, ran) == JS_PROMISE_PENDING ? NULL : JS_ToCString(realm, reason);
    printf("FAIL the script did not end: %s\n", text ? text : JS_PromiseState(realm, ran) == JS_PROMISE_PENDING ? "it waits for something that never comes" : "?");
    JS_FreeCString(realm, text);
    JS_FreeValue(realm, reason);
    return false;
}

#ifdef FORCE_GC_AT_MALLOC
/// Only those while a script runs. The birth of its realm alone brings thousands.
static long collections_seen;

static void counts_a_collection(JSRuntime *of, bool is_over)
{
    collections_seen += is_over;
}
#endif

/// Runs all jobs and takes what they throw, as a host does. What a stop throws would else wait for the next script: a text that cannot be
/// read throws nothing new while something is thrown already.
static void run_jobs(void)
{
    JSContext *job;
    int ended;
    while ((ended = JS_ExecutePendingJob(rt, &job)) != 0)
        if (ended < 0)
            JS_FreeValue(ctx, JS_GetException(ctx));
}

/// Runs all jobs, then one timer after the other in the order in which they were asked for, each with all its jobs, as a host does. A script
/// that was stopped has no more timers.
static void run_all(JSContext *realm)
{
    for (int i = 0; i < 1000000; i++) {
        run_jobs();
        JSValue more = JS_Eval(realm, "nextTimer()", 11, "timer.js", JS_EVAL_TYPE_GLOBAL);
        bool is_over = JS_VALUE_GET_TAG(more) != JS_TAG_BOOL || !JS_VALUE_GET_BOOL(more);
        if (JS_IsException(more))
            JS_FreeValue(realm, JS_GetException(realm));
        JS_FreeValue(realm, more);
        if (is_over)
            break;
    }
}

/// BYTECODE=1: the script is compiled, written as bytecode and let go of, and what is read again runs, as from the cache on the disk or out of a compiled program. BYTECODE=strip leaves out what only debugging needs.
static JSValue run_as_bytecode(JSContext *realm, const char *script, const char *name)
{
    size_t size;
    JSValue compiled = JS_Eval(realm, script, strlen(script), name, JS_EVAL_TYPE_GLOBAL | JS_EVAL_FLAG_COMPILE_ONLY);
    if (JS_IsException(compiled))
        return compiled;
    uint8_t *bytes = JS_WriteObject(realm, &size, compiled, JS_WRITE_OBJ_BYTECODE | (strcmp(getenv("BYTECODE"), "strip") ? 0 : JS_WRITE_OBJ_STRIP_DEBUG));
    JS_FreeValue(realm, compiled);
    JS_RunGC(rt);
    if (!bytes)
        return JS_EXCEPTION;
    compiled = JS_ReadObject(realm, bytes, size, JS_READ_OBJ_BYTECODE);
    js_free(realm, bytes);
    return JS_IsException(compiled) ? compiled : JS_EvalFunction(realm, compiled);
}

/// What a script prints, in a realm of its own, or NULL if it did not end. `first` and `count` are its arguments.
static char *seen_by(uint32_t calls, const char *script, const char *name, int kind, uint32_t first, int count)
{
    char before[1300];
    static const char after[] = "lines.join('\\n')";
    char *seen = NULL;
    int stops_before = stops_seen;
    translate_after(calls);
    JSContext *realm = JS_NewContext(rt);
    snprintf(before, sizeof(before),
             "globalThis.lines = [];  globalThis.timers = []; globalThis.setTimeout = f => { timers.push(f); }; globalThis.nextTimer = () => { const f = timers.shift(); if (!f) return false; try { f(); } catch {} return true; }; globalThis.performance = { now: () => 0 }; globalThis.process = { exit() {}, memoryUsage: Object.assign(() => ({ rss: 0, heapUsed: 0 }), { rss: () => 0 }), argv: ['', '', '%u', '%d'], env: {} };"
             "globalThis.console = { log: (...words) => { lines.push(words.join(' ')); } };",
             first, count);
    JS_FreeValue(realm, JS_Eval(realm, before, strlen(before), "before.js", JS_EVAL_TYPE_GLOBAL));
    JSValue global = JS_GetGlobalObject(realm);
    JSValue bun = JS_NewObject(realm);
    JS_SetPropertyStr(realm, bun, "gc", JS_NewCFunction(realm, bun_gc, "gc", 1));
    JS_SetPropertyStr(realm, global, "Bun", bun);
    JS_SetPropertyStr(realm, global, "withMemory", JS_NewCFunction(realm, with_memory, "withMemory", 2));
    JS_SetPropertyStr(realm, global, "nanoseconds", JS_NewCFunction(realm, nanoseconds, "nanoseconds", 0));
    JS_SetPropertyStr(realm, global, "closing", JS_NewCFunction(realm, closing, "closing", 1));
    JS_SetPropertyStr(realm, global, "evalScript", JS_NewCFunction(realm, eval_script, "evalScript", 1));
    JS_SetPropertyStr(realm, global, "evalInRealm", JS_NewCFunction(realm, eval_in_realm, "evalInRealm", 1));
    static const char *const borrows[] = { "borrowed", "borrowedNew", "borrowedNext" };
    for (int i = 0; i < 3; i++)
        JS_SetPropertyStr(realm, global, borrows[i], JS_NewCFunctionMagic(realm, borrowed, borrows[i], 1, JS_CFUNC_generic_magic, i));
    JS_FreeValue(realm, global);
#ifdef FORCE_GC_AT_MALLOC
    JS_SetCollectionHook(rt, counts_a_collection);
#endif
    JSValue ran = getenv("BYTECODE") ? run_as_bytecode(realm, script, name) : JS_Eval(realm, script, strlen(script), name, kind);
    bool was_thrown = JS_IsException(ran);
    if (was_thrown)
        show_error(realm);
    run_all(realm);
    if (JS_HasException(realm)) {
        if (stops_seen == stops_before)
            printf("NOTE: something thrown was left behind\n");
        JS_FreeValue(realm, JS_GetException(realm));
    }
#ifdef FORCE_GC_AT_MALLOC
    JS_SetCollectionHook(rt, NULL);
#endif
    if (was_thrown) {
    } else if (stops_seen == stops_before && !has_ended(realm, ran)) {
        failures++;
    } else {
        JSValue lines = JS_Eval(realm, after, strlen(after), "after.js", JS_EVAL_TYPE_GLOBAL);
        const char *text = JS_ToCString(realm, lines);
        seen = text ? strdup(text) : NULL;
        JS_FreeCString(realm, text);
        JS_FreeValue(realm, lines);
    }
    JS_FreeValue(realm, ran);
    JS_FreeContext(realm);
    if (other_realm)
        JS_FreeContext(other_realm);
    other_realm = NULL;
    JS_RunGC(rt);
    return seen;
}


/// ARENAS=n looks at the arenas at each `n`th question whether to stop, and after each script.
static int arenas_every, arenas_until;

static int  stops(JSContext *ctx, void *opaque)
{
    if (arenas_every && --arenas_until <= 0) {
        arenas_until = arenas_every;
        look_at_arenas();
    }
    if (polls_left <= 0 || --polls_left > 0)
        return 0;
    stops_seen++;
#ifdef __SANITIZE_ADDRESS__
#define SHOWS_STACK 1
#elif defined(__has_feature)
#if __has_feature(address_sanitizer)
#define SHOWS_STACK 1
#endif
#endif
#ifdef SHOWS_STACK
    if (getenv("HELD"))
        __sanitizer_print_stack_trace();
#endif
    stops_in_closings += closings_open > 0;
    return 1;
}

/// Says how much a script has printed and what its last line was, so that nobody has to believe that it ran.
static void show_last_line(const char *what, const char *seen)
{
    int count = seen && *seen;
    const char *last = seen ? seen : "";
    for (const char *at = last; *at; at++)
        if (*at == '\n')
            count++, last = at + 1;
    printf("%s, %d lines%s%.*s\n", what, count, count ? ", the last one: " : "", 160, last);
}

/// HELD=1 names the objects that somebody holds who is no object himself, at the end of all scripts. The realm of the harness is among them.
static void show_held(void)
{
    struct list_head *el;
    init_list_head(&rt->tmp_obj_list);
    gc_decref(rt);
    list_for_each(el, &rt->gc_obj_list) {
        JSGCObjectHeader *h = list_entry(el, JSGCObjectHeader, link);
        if (JS_REF_COUNT(h) <= 0)
            continue;
        JSObject *p = JS_GC_TYPE(h) == JS_GC_OBJ_TYPE_JS_OBJECT ? (JSObject *)h : NULL;
        printf("HELD %d times: type %d, class %d", JS_REF_COUNT(h), JS_GC_TYPE(h), p ? p->class_id : -1);
        JSShapeProperty *prs = p ? get_shape_prop(p->shape) : NULL;
        for (int i = 0; p && i < p->shape->prop_count && i < 6; i++) {
            char name[ATOM_GET_STR_BUF_SIZE];
            JSValue value = p->prop[i].u.value;
            printf(" %s", JS_AtomGetStrRT(rt, name, sizeof(name), prs[i].atom));
            if (!(prs[i].flags & JS_PROP_TMASK) && JS_VALUE_GET_TAG(value) == JS_TAG_STRING && !JS_VALUE_GET_STRING(value)->is_wide_char && JS_VALUE_GET_STRING(value)->kind == JS_STRING_KIND_NORMAL)
                printf("='%.*s'", (int)min_int(24, JS_VALUE_GET_STRING(value)->len), str8(JS_VALUE_GET_STRING(value)));
        }
        printf("\n");
    }
    gc_scan(rt);
}

static void the_attack_finds_nothing(void)
{
    FILE *file = fopen(getenv("SCRIPT"), "rb");
    CHECK(file != NULL);
    if (!file)
        return;
    fseek(file, 0, SEEK_END);
    long size = ftell(file);
    rewind(file);
    char *script = calloc(1, size + 1);
    CHECK(fread(script, 1, size, file) == (size_t)size);
    fclose(file);
    uint32_t first = atoi(getenv("FIRST"));
    int count = atoi(getenv("COUNT")), parts = atoi(getenv("PARTS"));
    rt->keeps_shapes = true;
    if (getenv("SETTLED"))
        JS_SetGCThreshold(rt, SIZE_MAX);
    engine_memory = getenv("ENGINE_MEMORY") ? strtoull(getenv("ENGINE_MEMORY"), NULL, 10) : 0;
    JS_SetMemoryLimit(rt, engine_memory);
    bool aims = getenv("CLOSINGS") && atoi(getenv("CLOSINGS"));
    int polls = getenv("POLLS") ? atoi(getenv("POLLS")) : 0;
    arenas_every = getenv("ARENAS") ? atoi(getenv("ARENAS")) : 0;
    if (polls || arenas_every)
        JS_SetInterruptHandler(rt, stops, NULL);
    for (int part = 0; part < parts; part++) {
        closings_open = 0;
        closings_left = aims ? 1 + first % 4 : 0;
        polls_left = polls && !aims ? 1 + (int)((first * 2654435761u >> 8) % polls) : 0;
        int stops_before = stops_seen;
        char *seen = seen_by(atoi(getenv("CALLS_BEFORE")), script, "attack.js", JS_EVAL_TYPE_MODULE, first, count);
        bool was_stopped = stops_seen != stops_before;
        CHECK(was_stopped || seen != NULL);
        if (seen && !*seen && !was_stopped) {
            printf("FAIL the script printed nothing\n");
            failures++;
        }
        if (seen && !polls)
            printf("%s\n", seen);
        if (polls)
            show_last_line(was_stopped ? "stopped" : "not stopped", seen);
        if (arenas_every)
            look_at_arenas();
        fflush(stdout);
        free(seen);
        first += count;
    }
    if (polls) {
        JS_FreeValue(ctx, JS_GetException(ctx));
        printf("stopped %d of %d, %d of them inside of return()\n", stops_seen, parts, stops_in_closings);
        if (!stops_seen) {
            printf("FAIL nothing was stopped\n");
            failures++;
        }
    }
    if (arenas_every)
        say_arenas();
#ifdef FORCE_GC_AT_MALLOC
    printf("collected %ld times\n", collections_seen);
    CHECK(collections_seen > 0);
#endif
#ifdef T2_NATIVE
    if (rt->t2_native_off)
        printf("NOTE: the memory for machine code was full (%zu KB). What came after that ran in the interpreter\n", (rt->t2_region ? (size_t)rt->t2_region->code_used : 0) >> 10);
#endif
    if (getenv("HELD"))
        show_held();
    free(script);
}

RUN_TESTS({ "the attack finds nothing", the_attack_finds_nothing })
