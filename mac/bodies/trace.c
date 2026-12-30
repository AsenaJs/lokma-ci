#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dlfcn.h>
#include <errno.h>
#include <netinet/in.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/uio.h>
#include <unistd.h>
#define FILES 4096
#define KEPT 48
struct call {
    long asked, said, start, skip;
    int error;
};
static struct line {
    int peer, bad;
    long next, seen;
    unsigned calls;
    struct call kept[KEPT];
} lines[FILES];
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static int shown, planted;
static int digit(char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'z' ? c - 'a' + 10 : -1; }
static long position(const char *b, long n)
{
    for (int k = 0; k < 8 && k + 8 < n; k++) {
        if (b[k] != '\n' || b[k + 8] != '\n')
            continue;
        long code = 0;
        for (int i = 1; i < 8; i++) {
            int d = digit(b[k + i]);
            if (d < 0)
                return -1;
            code = code * 36 + d;
        }
        return code * 8 - k - 1;
    }
    return -1;
}
static long header(const char *b, long n)
{
    if (n < 16 || memcmp(b, "HTTP/1.1 ", 9))
        return 0;
    for (long i = 9; i + 3 < n && i < 4096; i++)
        if (!memcmp(b + i, "\r\n\r\n", 4))
            return i + 4;
    return 0;
}
static int port(int fd, int peer)
{
    struct sockaddr_storage at;
    socklen_t size = sizeof at;
    if (peer ? getpeername(fd, (struct sockaddr *)&at, &size) : getsockname(fd, (struct sockaddr *)&at, &size))
        return -1;
    return ntohs(at.ss_family == AF_INET6 ? ((struct sockaddr_in6 *)&at)->sin6_port : ((struct sockaddr_in *)&at)->sin_port);
}
static long gave(int fd, const struct iovec *v, int count, long said)
{
    int error = errno;
    if (fd < 0 || fd >= FILES)
        return said;
    long asked = 0, skip = 0, start = -1, from = 0;
    for (int i = 0; i < count; i++) {
        const char *b = v[i].iov_base;
        long n = v[i].iov_len, h = i == 0 ? header(b, n) : 0;
        if (h) {
            skip = h;
            from = 1;
            if (n > h)
                start = position(b + h, n - h) == -1 ? 0 : position(b + h, n - h);
        } else if (start < 0)
            start = position(b, n);
        asked += n;
    }
    if (start < 0 && !from) {
        errno = error;
        return said;
    }
    pthread_mutex_lock(&lock);
    struct line *l = &lines[fd];
    if (getenv("PLANT") && !planted && said > 200000 && said < asked) {
        planted = 1;
        said -= 65536;
    }
    if (from) {
        l->peer = port(fd, 1);
        l->calls = 0;
        l->next = 0;
    } else if (start != l->next && shown++ < 20)
        fprintf(stderr, "TRACE the program gave data out of order: connection of port %d, position %ld was due, %ld was given\n", l->peer, l->next, start);
    l->kept[l->calls++ % KEPT] = (struct call){asked, said, start, skip, said < 0 ? error : 0};
    if (said > 0)
        l->next = from ? said - skip : start + said;
    pthread_mutex_unlock(&lock);
    errno = error;
    return said;
}
static void got(int fd, const char *b, long n)
{
    int error = errno;
    if (n <= 0 || fd < 0 || fd >= FILES) {
        errno = error;
        return;
    }
    pthread_mutex_lock(&lock);
    struct line *l = &lines[fd];
    long at = header(b, n);
    if (at) {
        l->seen = 0;
        l->bad = 0;
    } else if (l->seen < 0 || l->bad || (!l->seen && position(b, n) < 0))
        goto out;
    for (; at < n; at++, l->seen++) {
        long z = l->seen & 7, code = l->seen >> 3;
        char want = '\n';
        if (z < 7) {
            for (int i = 6; i > z; i--)
                code /= 36;
            code %= 36;
            want = code < 10 ? '0' + code : 'a' + code - 10;
        }
        if (b[at] == want)
            continue;
        l->bad = 1;
        if (shown++ < 20) {
            int mine = port(fd, 0);
            char text[41] = {0};
            for (int i = 0; i < 40 && at + i < n; i++)
                text[i] = b[at + i] < 32 ? '|' : b[at + i];
            fprintf(stderr, "TRACE the peer got something else: connection of port %d, position %ld, byte %ld of the %ld of one recv, it is the data of position %ld: %s\n", mine, l->seen, at, n, position(b + at, n - at), text);
            for (int f = 0; f < FILES; f++)
                if (lines[f].peer == mine && lines[f].calls)
                    for (unsigned c = lines[f].calls > KEPT ? lines[f].calls - KEPT : 0; c < lines[f].calls; c++) {
                        struct call *k = &lines[f].kept[c % KEPT];
                        fprintf(stderr, "TRACE   send %u: header %ld, from position %ld, %ld bytes given, %ld said to be sent, errno %d\n", c, k->skip, k->start, k->asked, k->said, k->error);
                    }
        }
        break;
    }
out:
    pthread_mutex_unlock(&lock);
    errno = error;
}
#ifdef __APPLE__
#define REAL(name) name
#define OURS(name) our_##name
#define INSTEAD(name) __attribute__((used, section("__DATA,__interpose"))) static struct { const void *ours, *real; } instead_##name = {(const void *)our_##name, (const void *)name};
#else
#define REAL(name) ((__typeof__(&name))dlsym(RTLD_NEXT, #name))
#define OURS(name) name
#define INSTEAD(name)
#endif
#define ONE struct iovec v = {(void *)b, n}
ssize_t OURS(send)(int fd, const void *b, size_t n, int flags) { ssize_t said = REAL(send)(fd, b, n, flags); ONE; return gave(fd, &v, 1, said); }
ssize_t OURS(write)(int fd, const void *b, size_t n) { ssize_t said = REAL(write)(fd, b, n); ONE; return fd < 3 ? said : gave(fd, &v, 1, said); }
ssize_t OURS(sendmsg)(int fd, const struct msghdr *m, int flags) { ssize_t said = REAL(sendmsg)(fd, m, flags); return gave(fd, m->msg_iov, (int)m->msg_iovlen, said); }
ssize_t OURS(writev)(int fd, const struct iovec *v, int count) { ssize_t said = REAL(writev)(fd, v, count); return gave(fd, v, count, said); }
ssize_t OURS(recv)(int fd, void *b, size_t n, int flags) { ssize_t came = REAL(recv)(fd, b, n, flags); if (!(flags & MSG_PEEK)) got(fd, b, came); return came; }
INSTEAD(send) INSTEAD(write) INSTEAD(sendmsg) INSTEAD(writev) INSTEAD(recv)
