/// Weak maps attacked from C (engine patch 0362): `SCRIPT=attack-weak-deaths.js FIRST=1 COUNT=50 PARTS=4`, built like attack.c. A script gets `full()`, `young()`, `watch(id, object)`, `isThere(id)`, `pool(kind, number, value)`,
/// `mortal(op, map, key, value)`: an object whose finalizer works on the maps of the pool while the collection that frees it still runs, `said()`: what the finalizers have done since the last question, `mapOfGoneRealm()` and `withMemory(bytes, work)`.
#include "harness.h"

enum { POOL = 8, WATCHED = 1 << 17, SAID = 1 << 14 };
enum { OP_DELETE_ONE, OP_SET_ONE, OP_SET_NEW, OP_READ, OP_DELETE_AND_SET, OP_COLLECT, OPS };

void Bun__WTFStringImpl__destroy(LkStringImpl *impl)
{
    free(impl);
}

typedef struct Watched {
    JSWeakRefRecord record;
    bool is_there;
} Watched;

static Watched watched[WATCHED];
static JSValue pools[3][POOL];
static int32_t saids[SAID];
static int said_count;
static bool ops_are_on = true;
static JSClassID mortal_class;
static long finalized, in_collections;

static JSValue call_map(JSContext *realm, JSValueConst map, const char *name, JSValueConst key, JSValueConst value)
{
    JSValue f = JS_GetPropertyStr(realm, map, name);
    JSValueConst args[2] = { key, value };
    JSValue answer = JS_Call(realm, f, map, 2, args);
    JS_FreeValue(realm, f);
    return answer;
}

static void mortal_finalizer(JSRuntime *of, JSValueConst self)
{
    int32_t work = (int32_t)(intptr_t)JS_GetOpaque(self, mortal_class);
    int op = work & 7, map = work >> 3 & 7, key = work >> 6 & 7, value = work >> 9 & 7;
    if (!work || !ops_are_on || !JS_IsObject(pools[0][map]) || !JS_IsObject(pools[1][key]) || !JS_IsObject(pools[2][value]))
        return;
    op--;
    finalized++;
    in_collections += of->gc_phase == JS_GC_PHASE_REMOVE_CYCLES;
    JSValue m = pools[0][map], k = pools[1][key], fresh, before = of->current_exception;
    size_t limit = of->malloc_state.malloc_limit;
    of->malloc_state.malloc_limit = 0;
    of->current_exception = JS_UNINITIALIZED;
    if (op == OP_DELETE_ONE || op == OP_DELETE_AND_SET)
        JS_FreeValue(ctx, call_map(ctx, m, "delete", k, JS_UNDEFINED));
    if (op == OP_SET_ONE || op == OP_DELETE_AND_SET)
        JS_FreeValue(ctx, call_map(ctx, m, "set", k, pools[2][value]));
    if (op == OP_SET_NEW) {
        for (int i = 0; i < 40; i++)
            JS_FreeValue(ctx, JS_NewArray(ctx));
        fresh = JS_NewObject(ctx);
        JS_SetPropertyStr(ctx, fresh, "number", JS_NewInt32(ctx, value));
        JS_FreeValue(ctx, call_map(ctx, m, "set", k, fresh));
        JS_FreeValue(ctx, fresh);
    }
    if (op == OP_COLLECT)
        JS_RunGC(of);
    if (op == OP_READ) {
        JS_FreeValue(ctx, call_map(ctx, m, "get", k, JS_UNDEFINED));
        JS_FreeValue(ctx, call_map(ctx, m, "has", k, JS_UNDEFINED));
    }
    if (JS_HasException(ctx))
        printf("FAIL a finalizer threw\n"), failures++, JS_FreeValue(ctx, JS_GetException(ctx));
    of->current_exception = before;
    of->malloc_state.malloc_limit = limit;
    if (said_count < SAID)
        saids[said_count++] = work;
}

static int32_t number_of(JSContext *realm, JSValueConst v)
{
    int32_t n = 0;
    JS_ToInt32(realm, &n, v);
    return n;
}

static JSValue full(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    JS_RunGC(rt);
    return JS_UNDEFINED;
}

static JSValue young(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    js_collect_young(rt);
    return JS_UNDEFINED;
}

static JSValue watch(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    Watched *w = &watched[number_of(realm, argv[0]) % WATCHED];
    js_watch_target(argv[1], &w->record, &w->is_there);
    return JS_UNDEFINED;
}

static JSValue is_there(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    return js_bool(watched[number_of(realm, argv[0]) % WATCHED].is_there);
}

static JSValue pool(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    JSValue *place = &pools[number_of(realm, argv[0]) % 3][number_of(realm, argv[1]) % POOL], old = *place;
    *place = js_dup(argv[2]);
    JS_FreeValue(realm, old);
    return JS_UNDEFINED;
}

static JSValue mortal(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    int32_t work = (number_of(realm, argv[0]) % OPS + 1) | (number_of(realm, argv[1]) & 7) << 3 | (number_of(realm, argv[2]) & 7) << 6 | (number_of(realm, argv[3]) & 7) << 9;
    JSValue object = JS_NewObjectClass(realm, mortal_class);
    if (!JS_IsException(object))
        JS_SetOpaque(object, (void *)(intptr_t)work);
    return object;
}

static JSValue said(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    int count = said_count;
    int32_t *now = malloc(sizeof(*now) * (count + 1));
    memcpy(now, saids, sizeof(*now) * count);
    said_count = 0;
    JSValue list = JS_NewArray(realm);
    for (int i = 0; i < count; i++)
        JS_SetPropertyUint32(realm, list, i, JS_NewInt32(realm, now[i]));
    free(now);
    return list;
}

static JSValue map_of_gone_realm(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    static const char text[] = "new WeakMap()";
    JSContext *other = JS_NewContext(rt);
    JSValue map = JS_Eval(other, text, sizeof(text) - 1, "other.js", JS_EVAL_TYPE_GLOBAL);
    JS_FreeContext(other);
    return map;
}

static JSValue with_memory(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    JS_SetMemoryLimit(rt, rt->malloc_state.malloc_size + number_of(realm, argv[0]));
    JSValue result = JS_Call(realm, argv[1], JS_UNDEFINED, 0, NULL);
    JS_SetMemoryLimit(rt, 0);
    if (!JS_IsException(result))
        return result;
    JS_FreeValue(realm, JS_GetException(realm));
    return JS_NewString(realm, "refused");
}

static JSValue say(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    const char *text = JS_ToCString(realm, argv[0]);
    printf("%s\n", text ? text : "?");
    failures += text && !strncmp(text, "WRONG", 5);
    JS_FreeCString(realm, text);
    return JS_UNDEFINED;
}

static void weak_maps_hold_what_they_should(void)
{
    static const JSClassDef definition = { "Mortal", .finalizer = mortal_finalizer };
    static const struct { const char *name; JSCFunction *work; int count; } functions[] = {
        { "full", full, 0 }, { "young", young, 0 }, { "watch", watch, 2 }, { "isThere", is_there, 1 }, { "pool", pool, 3 }, { "mortal", mortal, 4 },
        { "said", said, 0 }, { "mapOfGoneRealm", map_of_gone_realm, 0 }, { "withMemory", with_memory, 2 }, { "say", say, 1 },
    };
    FILE *file = fopen(getenv("SCRIPT"), "rb");
    CHECK(file != NULL);
    if (!file)
        return;
    char *script = calloc(1, 1 << 16);
    size_t size = fread(script, 1, (1 << 16) - 1, file);
    fclose(file);
    JS_NewClassID(rt, &mortal_class);
    JS_NewClass(rt, mortal_class, &definition);
    JS_SetClassProto(ctx, mortal_class, JS_NewObject(ctx));
    for (int i = 0; i < 3 * POOL; i++)
        pools[i / POOL][i % POOL] = JS_UNDEFINED;
    JSValue global = JS_GetGlobalObject(ctx);
    for (int i = 0; i < countof(functions); i++)
        JS_SetPropertyStr(ctx, global, functions[i].name, JS_NewCFunction(ctx, functions[i].work, functions[i].name, functions[i].count));
    int first = atoi(getenv("FIRST")), count = atoi(getenv("COUNT")), parts = atoi(getenv("PARTS"));
    for (int part = 0; part < parts; part++, first += count) {
        JS_SetPropertyStr(ctx, global, "FIRST", JS_NewInt32(ctx, first));
        JS_SetPropertyStr(ctx, global, "COUNT", JS_NewInt32(ctx, count));
        JS_SetPropertyStr(ctx, global, "SELF", js_bool(getenv("SELF") != NULL));
        JSValue ran = JS_Eval(ctx, script, size, "weak.js", JS_EVAL_TYPE_GLOBAL);
        if (JS_IsException(ran)) {
            JSValue error = JS_GetException(ctx);
            const char *text = JS_ToCString(ctx, error);
            printf("FAIL threw %s\n", text ? text : "?");
            failures++;
            JS_FreeCString(ctx, text);
            JS_FreeValue(ctx, error);
        }
        JS_FreeValue(ctx, ran);
        fflush(stdout);
    }
    JS_FreeValue(ctx, global);
    ops_are_on = false;
    for (int i = 0; i < 3 * POOL; i++) {
        JS_FreeValue(ctx, pools[i / POOL][i % POOL]);
        pools[i / POOL][i % POOL] = JS_UNDEFINED;
    }
    JS_RunGC(rt);
    printf("%ld finalizers worked, %ld of them inside of a collection\n", finalized, in_collections);
    CHECK(in_collections > 0);
    free(script);
}

RUN_TESTS({ "weak maps hold what they should", weak_maps_hold_what_they_should })
