"""count.py <copy of src/quickjs/jit2>: for a test build with -DJ2_ASKS. WALKS_TO=<file> then gets a line at the 1st, 2nd, 4th, 8th ... time that compiled code takes the short way for a name out of
a walk (`short`: `o[k]`, `own.call(o, k)`, `k in o`), that a walk begins without a list (`begun`) and that one ends (`ended`). Nothing is printed, so runs can still be compared. Only for a copy: it writes
into the files. A run after which the file has no line with `short` proves nothing about walks."""
import sys
at = sys.argv[1]
def edit(name, old, new):
    text = open(f"{at}/{name}").read()
    assert text.count(old) == 1, (name, text.count(old))
    open(f"{at}/{name}", "w").write(text.replace(old, new))
edit("ask.h", "static B2_CALLED no_inline void j2_do_ask_walk(const J2Asked *asked, const JSObject *p, const JSString *name, const JSObject *walk, uint64_t at)\n{\n",
     "static B2_CALLED no_inline void j2_do_ask_walk(const J2Asked *asked, const JSObject *p, const JSString *name, const JSObject *walk, uint64_t at)\n{\n    walks_say(\"short\", &walks_short);\n")
edit("run.h", "static FILE *j2_log;\n", """static FILE *j2_log;
#include <fcntl.h>
#include <unistd.h>
static uint64_t walks_short, walks_begun, walks_ended;
static no_inline void walks_say(const char *what, uint64_t *count)
{
    const uint64_t now = __atomic_add_fetch(count, 1, __ATOMIC_RELAXED);
    const char *to = now & (now - 1) ? NULL : getenv("WALKS_TO");
    const int file = to ? open(to, O_WRONLY | O_CREAT | O_APPEND, 0644) : -1;
    if (file >= 0)
        dprintf(file, "%s %llu\\n", what, (unsigned long long)now), close(file);
}
""")
edit("names.h", "    JSShape *shape = js_dup_shape(JS_VALUE_GET_OBJ(sp[-1])->shape);\n    JSObject *walk;\n", "    JSShape *shape = js_dup_shape(JS_VALUE_GET_OBJ(sp[-1])->shape);\n    JSObject *walk;\n    walks_say(\"begun\", &walks_begun);\n")
edit("names.h", "    own->walks[own->walk_count++] = walk;\n", "    own->walks[own->walk_count++] = walk;\n    walks_say(\"ended\", &walks_ended);\n")
