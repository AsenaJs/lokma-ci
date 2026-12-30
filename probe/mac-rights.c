/// What the system says of a program and its signature before any code is made, and what then happens to ordinary memory that becomes executable.
#include <errno.h>
#include <libkern/OSCacheControl.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <unistd.h>

extern int csops(pid_t pid, unsigned int ops, void *useraddr, size_t usersize);

static const uint32_t first[] = { 0x52800540, 0xd65f03c0 }, second[] = { 0x52800560, 0xd65f03c0 };

static int ordinary(void)
{
    size_t page = getpagesize();
    uint8_t *at = mmap(NULL, 4 * page, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
    if (at == MAP_FAILED)
        return 1;
    for (int turn = 0; turn < 4; turn++) {
        const uint32_t *code = turn % 2 ? second : first;
        if (mprotect(at, page, PROT_READ | PROT_WRITE))
            return 2;
        memcpy(at, code, sizeof(first));
        sys_icache_invalidate(at, sizeof(first));
        if (mprotect(at, page, PROT_READ | PROT_EXEC))
            return 3;
        if (((int (*)(void))at)() != 42 + turn % 2)
            return 4;
    }
    return 0;
}

static int official(void)
{
    size_t page = getpagesize();
    uint8_t *at = mmap(NULL, 4 * page, PROT_READ | PROT_WRITE | PROT_EXEC, MAP_PRIVATE | MAP_ANON | MAP_JIT, -1, 0);
    if (at == MAP_FAILED)
        return 1;
    for (int turn = 0; turn < 4; turn++) {
        if (pthread_jit_write_protect_supported_np())
            pthread_jit_write_protect_np(0);
        memcpy(at, turn % 2 ? second : first, sizeof(first));
        if (pthread_jit_write_protect_supported_np())
            pthread_jit_write_protect_np(1);
        sys_icache_invalidate(at, sizeof(first));
        if (((int (*)(void))at)() != 42 + turn % 2)
            return 4;
    }
    return 0;
}

static void apart(const char *what, int (*f)(void))
{
    int status = 0;
    pid_t child = fork();
    if (!child)
        _exit(f());
    waitpid(child, &status, 0);
    if (WIFSIGNALED(status))
        printf(" | %s: KILLED by %d", what, WTERMSIG(status));
    else
        printf(" | %s: %s", what, (const char *[]){ "runs", "no memory", "not writable again", "not executable", "wrong answer" }[WEXITSTATUS(status) % 5]);
}

int main(void)
{
    uint32_t flags = 0;
    int asked = csops(getpid(), 0, &flags, sizeof(flags));
    printf("csops %d flags %08x%s%s%s%s%s%s", asked, flags, flags & 0x2 ? " adhoc" : "", flags & 0x100 ? " hard" : "", flags & 0x200 ? " kill" : "", flags & 0x1000 ? " enforcement" : "",
        flags & 0x10000 ? " runtime" : "", flags & 0x20000 ? " linker" : "");
    printf(" | switch %d", pthread_jit_write_protect_supported_np());
    fflush(stdout);
    apart("ordinary", ordinary);
    apart("MAP_JIT", official);
    printf("\n");
    return 0;
}
