/// Where a thread cannot switch its code between writing and running: does mprotect do it, page by page, for memory with and without MAP_JIT?
#include <errno.h>
#include <libkern/OSCacheControl.h>
#include <pthread.h>
#include <setjmp.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

static sigjmp_buf back;
static void on(int signal) { siglongjmp(back, signal); }

static const char *writes(uint8_t *at)
{
    int signal = sigsetjmp(back, 1);
    if (signal)
        return signal == SIGBUS ? "stopped, SIGBUS" : "stopped, SIGSEGV";
    *(volatile uint32_t *)at = 0x52800540;
    return "goes through";
}

static const char *runs(uint8_t *at)
{
    static char text[40];
    int signal = sigsetjmp(back, 1);
    if (signal)
        return signal == SIGBUS ? "stopped, SIGBUS" : "stopped, SIGSEGV";
    snprintf(text, sizeof(text), "says %d", ((int (*)(void))at)());
    return text;
}

static void look(const char *what, int flags, int first)
{
    enum { SIZE = 1 << 20 };
    static const uint32_t answer[] = { 0x52800540, 0xd65f03c0 };
    uint8_t *at = mmap(NULL, SIZE, first, MAP_PRIVATE | MAP_ANON | flags, -1, 0);
    printf("%s: %s\n", what, at == MAP_FAILED ? strerror(errno) : "given");
    if (at == MAP_FAILED)
        return;
    size_t page = getpagesize();
    uint8_t *second = at + page;
    pthread_jit_write_protect_np(0);
    for (int turn = 0; turn < 2; turn++) {
        printf("  to writing: %s", mprotect(at, 2 * page, PROT_READ | PROT_WRITE) ? strerror(errno) : "yes");
        printf(", a write %s\n", writes(at));
        memcpy(at, answer, sizeof(answer));
        memcpy(second, answer, sizeof(answer));
        printf("  to running: %s", mprotect(at, page, PROT_READ | PROT_EXEC) ? strerror(errno) : "yes");
        sys_icache_invalidate(at, sizeof(answer));
        sys_icache_invalidate(second, sizeof(answer));
        printf(", the code %s, a write %s", runs(at), writes(at));
        printf(", the page behind it, still for writing, %s\n", runs(second));
    }
    pthread_jit_write_protect_np(1);
    munmap(at, SIZE);
}

int main(void)
{
    struct sigaction action = { .sa_handler = on };
    sigaction(SIGBUS, &action, NULL);
    sigaction(SIGSEGV, &action, NULL);
    setvbuf(stdout, NULL, _IONBF, 0);
    printf("a thread can switch: %d\n", pthread_jit_write_protect_supported_np());
    look("MAP_JIT, all rights", MAP_JIT, PROT_READ | PROT_WRITE | PROT_EXEC);
    look("MAP_JIT, read and write", MAP_JIT, PROT_READ | PROT_WRITE);
    look("without MAP_JIT", 0, PROT_READ | PROT_WRITE);
    return 0;
}
