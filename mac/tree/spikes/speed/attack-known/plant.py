"""plant.py <quickjs folder of a copy with 0098>: puts mistakes into the copy that PLANT=<number> switches on, 0 is none. Never on a stage that somebody uses."""
import sys
folder = sys.argv[1]
def change(name, pairs):
    path = f"{folder}/jit/{name}"; text = open(path).read()
    if "PLANTED(" in text: sys.exit(f"{path} has them already")
    for old, new in pairs:
        if text.count(old) != 1: sys.exit(f"{path}: {text.count(old)} times: {old[:80]}")
        text = text.replace(old, new)
    open(path, "w").write(text)
change("t2.h", [("static const T2Code t2_no_code;", '''static const T2Code t2_no_code;
#include <stdlib.h>
static int t2_planted = -1;
#define PLANTED(n) ((t2_planted < 0 ? t2_planted = getenv("PLANT") ? atoi(getenv("PLANT")) : 0 : t2_planted) == (n))''')])
change("t2_run.h", [
    ("static inline __attribute__((always_inline)) const T2Code *t2_other_code(T2IC *ic, const T2Code *code)\n{\n", "static inline __attribute__((always_inline)) const T2Code *t2_other_code(T2IC *ic, const T2Code *code)\n{\n    const T2Code *before = (const T2Code *)ic->key;\n"),
    ("        ic->key = ic->patience <= T2_CHANGES ? (void *)code : (void *)&t2_no_code;\n    }\n    return code;", "        ic->key = ic->patience <= T2_CHANGES || PLANTED(8) ? (void *)code : (void *)&t2_no_code;\n    }\n    if (PLANTED(3) && code && before != &t2_no_code) return before;\n    return code;"),
    ("    sf->cur_pc = (uint8_t *)ic->pc;\n    if (likely(T2_TAG(argv[-1]) == JS_TAG_OBJECT) && likely(ctx->interrupt_counter > 1)) {", "    if (!PLANTED(6)) sf->cur_pc = (uint8_t *)ic->pc;\n    if (likely(T2_TAG(argv[-1]) == JS_TAG_OBJECT) && likely(ctx->interrupt_counter > 1)) {"),
    ("            if (unlikely(p->u.func.function_bytecode->t2 != assumed) &&", '''            bool is_same = p->u.func.function_bytecode->t2 == assumed, knows = assumed && assumed != &t2_no_code;
            if (PLANTED(1) && knows && p->u.func.function_bytecode->t2) is_same = true;
            if (PLANTED(2) && knows && ic->patience > 4 && p->u.func.function_bytecode->t2) is_same = true;
            if (PLANTED(4) && knows && p->u.func.function_bytecode->arg_count == assumed->head.arg_count && p->u.func.function_bytecode->t2) is_same = true;
            if (PLANTED(8) && knows && ic->patience > 8 && p->u.func.function_bytecode->t2) is_same = true;
            if (PLANTED(9) && knows) { static volatile int looked; looked = assumed->head.arg_count; }
            if (unlikely(!is_same) &&'''),
    ("            if (likely(argc <= (int)code->head.arg_count) &&", "            if (likely(argc <= (int)code->head.arg_count || PLANTED(7)) &&"),
    ("    ret = t2_go(code, code->start, fp, code->realm, sf);", "    ret = t2_go(code, code->start, fp, PLANTED(5) ? caller_ctx : code->realm, sf);"),
])
change("t2_build.h", [("t->ics[t->ic_count - 1].key = (void *)&t2_no_code;", "t->ics[t->ic_count - 1].key = PLANTED(10) ? NULL : (void *)&t2_no_code;")])
