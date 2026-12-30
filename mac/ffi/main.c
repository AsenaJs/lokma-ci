#include "libtcc.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

uint64_t got[128];
int got_count;
static int wrong, checked;
void check(int number, int count, const uint64_t *want)
{
    checked++;
    if (got_count == count && !memcmp(got, want, count * 8))
        return;
    if (wrong++ < 6) {
        printf("  WRONG signature %d:", number);
        for (int i = 0; i < count; i++)
            if (got[i] != want[i])
                printf(" value %d is %llx, wanted %llx;", i, (unsigned long long)got[i], (unsigned long long)want[i]);
        printf("\n");
    }
}
static void say(void *opaque, const char *text) { fprintf(stderr, "tcc: %s\n", text); }
#ifdef TAKE_BY_CLANG
#include "take_names.h"
#endif
#ifdef GIVE_BY_CLANG
extern void give(void);
#include "slots.h"
#endif
int main(int argc, char **argv)
{
    TCCState *s = tcc_new();
    tcc_set_error_func(s, NULL, say);
    tcc_set_options(s, "-nostdlib -nostdinc");
    tcc_add_include_path(s, argv[2]);
    tcc_set_output_type(s, TCC_OUTPUT_MEMORY);
    FILE *file = fopen(argv[1], "r");
    static char text[1 << 24];
    text[fread(text, 1, sizeof(text) - 1, file)] = 0;
    tcc_add_symbol(s, "got", got);
    tcc_add_symbol(s, "got_count", &got_count);
    tcc_add_symbol(s, "check", check);
    tcc_add_symbol(s, "memset", memset);
    tcc_add_symbol(s, "memcpy", memcpy);
    tcc_add_symbol(s, "memmove", memmove);
#ifdef TAKE_BY_CLANG
    add_takes(s);
#endif
    if (tcc_compile_string(s, text) < 0 || tcc_relocate(s) < 0)
        return 2;
#ifdef GIVE_BY_CLANG
    for (int i = 0; i < SLOTS; i++) {
        char name[32];
        snprintf(name, sizeof(name), "take_%d", i);
        slots[i] = tcc_get_symbol(s, name);
        if (!slots[i])
            return 3;
    }
    give();
#else
    ((void (*)(void))tcc_get_symbol(s, "give"))();
#endif
    printf("%d signatures, %d wrong\n", checked, wrong);
    return wrong != 0;
}
