#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/uio.h>
#include <sys/wait.h>
#include <unistd.h>
#define LINES 64
#define BODY (4 << 20)
static char body[BODY], head[] = "HTTP/1.1 200 OK\r\nDate: Thu, 01 Jan 1970 00:00:00 GMT\r\nContent-Length: 4194304\r\n\r\n";
#define HEAD ((long)sizeof(head) - 1)
static char want(long at) { return at < HEAD ? head[at] : body[at - HEAD]; }
static void free_running(int fd) { fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK); }
static int serve(int listener, int rounds)
{
    long more = 0;
    for (int round = 0; round < rounds; round++) {
        struct pollfd p[LINES];
        long sent[LINES];
        int open = LINES;
        for (int i = 0; i < LINES; i++) {
            p[i].fd = accept(listener, 0, 0);
            p[i].events = POLLIN;
            free_running(p[i].fd);
            sent[i] = -1;
        }
        while (open) {
            poll(p, LINES, 1000);
            for (int i = 0; i < LINES; i++) {
                if (p[i].fd < 0 || !p[i].revents)
                    continue;
                if (sent[i] < 0) {
                    char ask[256];
                    if (read(p[i].fd, ask, sizeof ask) <= 0)
                        continue;
                    sent[i] = 0;
                    p[i].events = POLLOUT;
                }
                long left = HEAD + BODY - sent[i], n;
                if (sent[i] < HEAD) {
                    struct iovec v[2] = {{head + sent[i], HEAD - sent[i]}, {body, BODY}};
                    n = writev(p[i].fd, v, 2);
                } else
                    n = send(p[i].fd, body + sent[i] - HEAD, left, 0);
                if (n > left) {
                    more++;
                    n = left;
                }
                if (n > 0)
                    sent[i] += n;
                else if (n < 0 && errno != EAGAIN && errno != EINTR && errno != ENOBUFS)
                    sent[i] = HEAD + BODY;
                if (sent[i] >= HEAD + BODY) {
                    shutdown(p[i].fd, SHUT_WR);
                    char rest[64];
                    fcntl(p[i].fd, F_SETFL, 0);
                    while (read(p[i].fd, rest, sizeof rest) > 0) {
                    }
                    close(p[i].fd);
                    p[i].fd = -1;
                    open--;
                }
            }
        }
    }
    if (more)
        printf("  the kernel said %ld times that it sent more than it was given\n", more);
    fflush(stdout);
    return 0;
}
int main(int argc, char **argv)
{
    int rounds = atoi(argv[1]), wrong = 0, shown = 0;
    for (long i = 0; i < BODY; i += 8) {
        char text[16];
        snprintf(text, sizeof text, "%07lx\n", i / 8);
        memcpy(body + i, text, 8);
    }
    struct sockaddr_in at = {.sin_family = AF_INET, .sin_addr.s_addr = htonl(INADDR_LOOPBACK)};
    socklen_t size = sizeof at;
    int listener = socket(AF_INET, SOCK_STREAM, 0);
    bind(listener, (struct sockaddr *)&at, size);
    listen(listener, 128);
    getsockname(listener, (struct sockaddr *)&at, &size);
    if (!fork())
        _exit(serve(listener, rounds));
    static char got[512 << 10];
    for (int round = 0; round < rounds; round++) {
        struct pollfd p[LINES];
        long seen[LINES], bad[LINES];
        int open = LINES;
        for (int i = 0; i < LINES; i++) {
            p[i].fd = socket(AF_INET, SOCK_STREAM, 0);
            p[i].events = POLLIN;
            seen[i] = 0;
            bad[i] = -1;
            if (connect(p[i].fd, (struct sockaddr *)&at, sizeof at))
                return perror("connect"), 2;
            if (write(p[i].fd, "GET / HTTP/1.1\r\n\r\n", 18) != 18)
                return 2;
            free_running(p[i].fd);
        }
        while (open) {
            poll(p, LINES, 1000);
            for (int i = 0; i < LINES; i++) {
                if (p[i].fd < 0 || !p[i].revents)
                    continue;
                long n = read(p[i].fd, got, sizeof got);
                if (n > 0) {
                    for (long k = 0; k < n && bad[i] < 0; k++)
                        if (seen[i] + k >= HEAD + BODY || got[k] != want(seen[i] + k)) {
                            bad[i] = seen[i] + k;
                            if (shown++ < 5) {
                                printf("  wrong from %ld: ", bad[i]);
                                for (long z = k; z < n && z < k + 40; z++)
                                    putchar(got[z] == '\n' || got[z] == '\r' ? '|' : got[z]);
                                putchar('\n');
                            }
                        }
                    seen[i] += n;
                } else if (n == 0 || errno != EAGAIN) {
                    if (bad[i] >= 0 || seen[i] != HEAD + BODY) {
                        wrong++;
                        if (shown++ < 10)
                            printf("  %ld bytes came, %ld were given\n", seen[i], HEAD + BODY);
                    }
                    close(p[i].fd);
                    p[i].fd = -1;
                    open--;
                }
            }
        }
    }
    wait(0);
    printf("  C program: %d of %d answers wrong\n", wrong, rounds * LINES);
    return 0;
}
