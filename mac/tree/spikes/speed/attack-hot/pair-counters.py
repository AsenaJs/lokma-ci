"""usage: pair-counters.py <copy of a folder quickjs>   Puts counters into the engine for attack-hot/pair.mjs: which saved copy of a program a function comes from,
whose dead code lay where new code is written, and which functions waited meanwhile. MUTANT=14 frees the code of functions that still wait, at each save. The sizes
of the region come from ATTACK_CODE and ATTACK_DATA. Dead code is filled with traps as in a debug build. PAIR_FILE gets one line for each save."""
import sys
folder = sys.argv[1]
def change(name, pairs):
    path = f"{folder}/{name}"; text = open(path).read()
    for old, new in pairs:
        if text.count(old) != 1: sys.exit(f"{name}: {text.count(old)} places for\n{old}")
        text = text.replace(old, new)
    open(path, "w").write(text)
counters = r'''
enum { PAIR_CELLS = 1 << 20, PAIR_COPIES = 1 << 14 };
enum { PAIR_MADE, PAIR_DIED, PAIR_REUSED, PAIR_REUSED_OLD_WAITS, PAIR_REUSED_SAME_WAITS, PAIR_WOKE, PAIR_WOKE_AFTER, PAIR_PLANTED, PAIR_NO_ROOM, PAIR_COUNTS };
static unsigned pair_copy = 1, pair_dead[PAIR_CELLS], pair_waiting[PAIR_COPIES];
static unsigned long pair_counts[PAIR_COUNTS];
static size_t attack_size(const char *name, size_t usual) { const char *text = getenv(name); return text ? strtoul(text, NULL, 10) << 10 : usual; }
static bool pair_old_ones_wait(unsigned copy)
{
    for (unsigned i = 1; i < copy && i < PAIR_COPIES; i++)
        if (pair_waiting[i])
            return true;
    return false;
}
static void pair_code_made(size_t at, size_t size, unsigned copy)
{
    bool is_reused = false, waits = false;
    for (size_t i = at / 16; i < (at + size) / 16 && i < PAIR_CELLS; i++) {
        unsigned dead = pair_dead[i];
        pair_dead[i] = 0;
        if (copy && dead && dead < copy) {
            is_reused = true;
            waits |= dead < PAIR_COPIES && pair_waiting[dead];
        }
    }
    pair_counts[PAIR_MADE] += copy != 0;
    if (!is_reused)
        return;
    pair_counts[PAIR_REUSED]++;
    pair_counts[PAIR_REUSED_SAME_WAITS] += waits;
    pair_counts[PAIR_REUSED_OLD_WAITS] += pair_old_ones_wait(copy);
}
static void pair_code_gone(size_t at, size_t size, unsigned copy)
{
    pair_counts[PAIR_DIED] += copy != 0;
    for (size_t i = at / 16; i < (at + size) / 16 && i < PAIR_CELLS; i++)
        pair_dead[i] = copy;
}
'''
change("engine/quickjs.c", [
    ("#define JS_INTERRUPT_COUNTER_INIT 10000\n", "#define JS_INTERRUPT_COUNTER_INIT 10000\n" + counters),
    ("    uint32_t t2_calls;\n    uint32_t t2_loops;\n} JSFunctionBytecode;", "    uint32_t t2_calls;\n    uint32_t t2_loops;\n    uint32_t pair_copy;\n    uint32_t pair_waits;\n    uint64_t pair_room;\n} JSFunctionBytecode;"),
    ("    uint32_t t2_near;\n    JSStackFrame frame;\n} JSAsyncFunctionState;", "    uint32_t t2_near;\n    JSStackFrame frame;\n    unsigned long pair_then;\n    unsigned pair_copy;\n} JSAsyncFunctionState;"),
    ("static __exception int async_func_init(", "static void pair_waits(JSAsyncFunctionState *s, JSFunctionBytecode *b)\n{\n    s->pair_copy = b->pair_copy;\n    s->pair_then = pair_counts[PAIR_REUSED];\n    if (!s->pair_copy)\n        return;\n    b->pair_waits++;\n    pair_waiting[s->pair_copy % PAIR_COPIES]++;\n}\n\nstatic __exception int async_func_init("),
    ("    sf->cur_func = js_dup(func_obj);\n    s->this_val = js_dup(this_obj);\n", "    sf->cur_func = js_dup(func_obj);\n    pair_waits(s, b);\n    s->this_val = js_dup(this_obj);\n"),
    ("    JS_FreeValueRT(rt, sf->cur_func);\n    JS_FreeValueRT(rt, s->this_val);\n", "    if (s->pair_copy) {\n        JS_VALUE_GET_OBJ(sf->cur_func)->u.func.function_bytecode->pair_waits--;\n        pair_waiting[s->pair_copy % PAIR_COPIES]--;\n    }\n    JS_FreeValueRT(rt, sf->cur_func);\n    JS_FreeValueRT(rt, s->this_val);\n"),
    ("    if (T2_IS_BUILT && !s->throw_flag) {\n        JSStackFrame *sf = &s->frame;\n", "    if (s->pair_copy && s->pair_copy < pair_copy && JS_VALUE_GET_OBJ(s->frame.cur_func)->u.func.function_bytecode->t2) {\n        pair_counts[PAIR_WOKE]++;\n        pair_counts[PAIR_WOKE_AFTER] += pair_counts[PAIR_REUSED] > s->pair_then;\n    }\n    s->pair_then = pair_counts[PAIR_REUSED];\n    if (T2_IS_BUILT && !s->throw_flag) {\n        JSStackFrame *sf = &s->frame;\n"),
])
path = f"{folder}/engine/quickjs.c"; text = open(path).read()
old = "    add_gc_object(ctx->rt, &b->header, JS_GC_OBJ_TYPE_FUNCTION_BYTECODE);\n"
if text.count(old) != 2: sys.exit(f"{text.count(old)} places where bytecode is made")
text = text.replace(old, "    b->pair_copy = pair_copy_of(ctx, b->filename);\n    b->pair_waits = 0;\n" + old)
first = text.index("static JSValue js_create_function(JSContext *ctx, JSFunctionDef *fd)\n{")
text = text[:first] + "/// Only functions of the attacked program have a copy.\nstatic unsigned pair_copy_of(JSContext *ctx, JSAtom filename)\n{\n    char name[256];\n    JS_AtomGetStrRT(ctx->rt, name, sizeof(name), filename);\n    return strstr(name, \"pair-program\") ? pair_copy : 0;\n}\n\n" + text[first:]
open(path, "w").write(text)
change("jit/t2_target.h", [("#define T2_LARGE_CODE_SIZE ((size_t)96 << 20)\n#define T2_LARGE_DATA_SIZE ((size_t)24 << 20)", "#define T2_LARGE_CODE_SIZE attack_size(\"ATTACK_CODE\", (size_t)96 << 20)\n#define T2_LARGE_DATA_SIZE attack_size(\"ATTACK_DATA\", (size_t)24 << 20)")])
change("jit/t2_native.h", [
    ("#ifndef NDEBUG\n    enum { TRAP = 0xcc };", "#if 1\n    enum { TRAP = 0xcc };"),
    ("region->data_used + data_size > region->memory.data_size)\n            return NULL;", "region->data_used + data_size > region->memory.data_size)\n            return pair_counts[PAIR_NO_ROOM]++, NULL;"),
])
change("jit/t2_build.h", [
    ("    b->t2 = code;\n", "    b->t2 = code;\n    pair_code_made(code->block->code, code->block->code_size, b->pair_copy);\n"),
    ("    t2_native_freed(code->block);\n", "    if (code->block)\n        pair_code_gone(code->block->code, code->block->code_size, code->b->pair_copy);\n    t2_native_freed(code->block);\n"),
])
change("glue/vm.c", [
    ("void JSC__JSGlobalObject__reload(JSContext *ctx)\n{\n    lk_module_clear(ctx);\n", r'''/// Looks through the blocks, plants the mistake and writes down what was counted.
static void pair_saved(JSRuntime *rt)
{
    T2Region *region = &t2_region;
    const char *file = getenv("PAIR_FILE"), *mutant = getenv("MUTANT");
    size_t used = 0, free_blocks = 0, listed = 0;
    struct list_head *el;
    if (mutant && atoi(mutant) == 14) {
        list_for_each(el, &rt->t2_codes) {
            T2Code *code = list_entry(el, T2Code, link);
            if (code->block && code->b->pair_copy && code->b->pair_copy < pair_copy && code->b->pair_waits) {
                pair_code_gone(code->block->code, code->block->code_size, code->b->pair_copy);
                t2_give_block(code->block);
                code->block = NULL;
                pair_counts[PAIR_PLANTED]++;
            }
        }
    }
    T2Block *block = region->last, *before = NULL;
    while (block && block->before)
        block = t2_block_before(block);
    for (; block; before = block, block = t2_block_behind(region, block)) {
        if (block->before != (before ? before->data_size : 0) || (before && block->code != before->code + before->code_size) || (block->is_free && before && before->is_free))
            fprintf(stderr, "BLOCKS out of order\n"), abort();
        free_blocks += block->is_free;
        used += block->is_free ? 0 : block->code_size;
    }
    for (block = region->free; block; block = block->next)
        listed++;
    if (listed != free_blocks)
        fprintf(stderr, "BLOCKS do not add up\n"), abort();
    FILE *to = file ? fopen(file, "a") : NULL;
    if (!to)
        return;
    fprintf(to, "copy %u made %lu died %lu reused %lu reused_while_old_wait %lu reused_while_same_copy_waits %lu woke_old %lu woke_after_reuse %lu planted %lu no_room %lu used_kb %zu region_kb %zu\n", pair_copy, pair_counts[PAIR_MADE], pair_counts[PAIR_DIED], pair_counts[PAIR_REUSED], pair_counts[PAIR_REUSED_OLD_WAITS], pair_counts[PAIR_REUSED_SAME_WAITS], pair_counts[PAIR_WOKE], pair_counts[PAIR_WOKE_AFTER], pair_counts[PAIR_PLANTED], pair_counts[PAIR_NO_ROOM], used >> 10, region->memory.code_size >> 10);
    fclose(to);
}

void JSC__JSGlobalObject__reload(JSContext *ctx)
{
    pair_copy++;
    lk_module_clear(ctx);
'''),
    ("    if (++vm_realm(ctx)->reloads % 2 == 0)\n        vm_collect(ctx->rt);\n}", "    if (++vm_realm(ctx)->reloads % 2 == 0)\n        vm_collect(ctx->rt);\n    pair_saved(ctx->rt);\n}"),
])
print("counters are in")
