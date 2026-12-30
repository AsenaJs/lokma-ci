/// Objects that only their own functions hold, attacked from C (engine patches 0298 and 0341): `SCRIPT=attack-self-holders.js FIRST=1 COUNT=50 PARTS=4`, built like weak.c. The script leaves a function `next` behind, which is called until it gives a negative number. What it gives is done
/// between two calls, when no script runs: 1 asks who holds the objects, 2 does it only if the event loop would, 3 collects, 0 nothing. It gets `watch(id, object)`, `isThere(id)`, `taker(number, object)`: an object whose finalizer takes hold of another one if that still lives, `taken()`: that one, and `say(text)`.
/// `NO_COLLECTOR=1`: nothing but 3 collects.
#include "harness.h"

enum { WATCHED = 1 << 17 };

void Bun__WTFStringImpl__destroy(LkStringImpl *impl)
{
    free(impl);
}

typedef struct Watched {
    JSWeakRefRecord record;
    bool is_there;
} Watched;

static Watched watched[WATCHED];
static JSClassID taker_class;
static JSValue has_taken;

static int32_t number_of(JSContext *realm, JSValueConst v)
{
    int32_t n = 0;
    JS_ToInt32(realm, &n, v);
    return n;
}

typedef struct Taker {
    Watched watched;
    JSObject *object;
} Taker;

static Taker takers[256];

static void taker_finalizer(JSRuntime *of, JSValueConst self)
{
    Taker *t = JS_GetOpaque(self, taker_class);
    if (!t || !t->watched.is_there || of->gc_phase == JS_GC_PHASE_REMOVE_CYCLES || JS_REF_COUNT(t->object) == 0)
        return;
    JS_REF_COUNT_INC(t->object);
    JS_FreeValueRT(of, has_taken);
    has_taken = JS_MKPTR(JS_TAG_OBJECT, t->object);
}

static JSValue taker(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    Taker *t = &takers[number_of(realm, argv[0]) % countof(takers)];
    JSValue object = JS_NewObjectClass(realm, taker_class);
    if (t->watched.is_there)
        return object;
    js_watch_target(argv[1], &t->watched.record, &t->watched.is_there);
    t->object = JS_VALUE_GET_OBJ(argv[1]);
    JS_SetOpaque(object, t);
    return object;
}

static JSValue taken(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    JSValue it = has_taken;
    has_taken = JS_UNDEFINED;
    return it;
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

static JSValue say(JSContext *realm, JSValueConst self, int argc, JSValueConst *argv)
{
    const char *text = JS_ToCString(realm, argv[0]);
    printf("%s\n", text ? text : "?");
    failures += text && !strncmp(text, "WRONG", 5);
    JS_FreeCString(realm, text);
    return JS_UNDEFINED;
}

static void what_holds_itself_dies_in_time(void)
{
    static const struct { const char *name; JSCFunction *work; int count; } functions[] = {
        { "watch", watch, 2 }, { "isThere", is_there, 1 }, { "taker", taker, 2 }, { "taken", taken, 0 }, { "say", say, 1 },
    };
    FILE *file = fopen(getenv("SCRIPT"), "rb");
    CHECK(file != NULL);
    if (!file)
        return;
    setvbuf(stdout, NULL, _IOLBF, 0);
    char *script = calloc(1, 1 << 16);
    size_t size = fread(script, 1, (1 << 16) - 1, file);
    fclose(file);
    has_taken = JS_UNDEFINED;
    JS_NewClassID(rt, &taker_class);
    JS_NewClass(rt, taker_class, &(JSClassDef){ .class_name = "Taker", .finalizer = taker_finalizer });
    JS_SetClassProto(ctx, taker_class, JS_NewObject(ctx));
    if (getenv("NO_COLLECTOR"))
        JS_SetGCThreshold(rt, SIZE_MAX);
    JSValue global = JS_GetGlobalObject(ctx);
    for (int i = 0; i < countof(functions); i++)
        JS_SetPropertyStr(ctx, global, functions[i].name, JS_NewCFunction(ctx, functions[i].work, functions[i].name, functions[i].count));
    int first = atoi(getenv("FIRST")), count = atoi(getenv("COUNT")), parts = atoi(getenv("PARTS"));
    for (int part = 0; part < parts; part++, first += count) {
        JS_SetPropertyStr(ctx, global, "FIRST", JS_NewInt32(ctx, first));
        JS_SetPropertyStr(ctx, global, "COUNT", JS_NewInt32(ctx, count));
        JSValue ran = JS_Eval(ctx, script, size, "self.js", JS_EVAL_TYPE_GLOBAL);
        if (JS_IsException(ran)) {
            JSValue error = JS_GetException(ctx);
            const char *text = JS_ToCString(ctx, error);
            printf("FAIL threw %s\n", text ? text : "?");
            failures++;
            JS_FreeCString(ctx, text);
            JS_FreeValue(ctx, error);
        }
        JS_FreeValue(ctx, ran);
        for (int step = 0; step < 1000000; step++) {
            JSValue next = JS_GetPropertyStr(ctx, global, "next"), answer = JS_Call(ctx, next, JS_UNDEFINED, 0, NULL);
            JS_FreeValue(ctx, next);
            if (JS_IsException(answer)) {
                JSValue error = JS_GetException(ctx);
                const char *text = JS_ToCString(ctx, error);
                printf("FAIL a step threw %s\n", text ? text : "?");
                failures++;
                JS_FreeCString(ctx, text);
                JS_FreeValue(ctx, error);
                break;
            }
            int what = number_of(ctx, answer);
            JS_FreeValue(ctx, answer);
            if (what < 0)
                break;
            jobs();
            if (what == 1 || (what == 2 && js_has_self_held_to_ask(rt)))
                js_ask_self_held(rt);
            if (what == 3)
                JS_RunGC(rt);
        }
        fflush(stdout);
    }
    JS_FreeValue(ctx, has_taken);
    has_taken = JS_UNDEFINED;
    JS_FreeValue(ctx, global);
    JS_RunGC(rt);
    free(script);
}

RUN_TESTS({ "what holds itself dies in time", what_holds_itself_dies_in_time })
