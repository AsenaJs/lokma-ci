/// Writes down what a program asks of the network on macOS, and which programs it starts. dyld loads it into the program
/// (DYLD_INSERT_LIBRARIES) and gives its functions in the place of the system's. No rights are needed. Every line goes
/// to the file that WATCH_LOG names. Programs of Apple take no such library: they show up as started, not what they ask.
#include <arpa/inet.h>
#include <dlfcn.h>
#include <dns_sd.h>
#include <fcntl.h>
#include <netdb.h>
#include <netinet/in.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/uio.h>
#include <unistd.h>

#define INSTEAD(ours, theirs) \
    __attribute__((used, section("__DATA,__interpose"))) static const void *const instead_##ours[] = { (const void *)ours, (const void *)theirs }

struct msghdr_x {
    struct msghdr message;
    size_t length;
};

extern int connect_without_cancel(int, const struct sockaddr *, socklen_t) __asm("_connect$NOCANCEL");
extern ssize_t sendto_without_cancel(int, const void *, size_t, int, const struct sockaddr *, socklen_t) __asm("_sendto$NOCANCEL");
extern ssize_t sendmsg_without_cancel(int, const struct msghdr *, int) __asm("_sendmsg$NOCANCEL");
extern ssize_t sendmsg_x(int, const struct msghdr_x *, u_int, int);
extern int getaddrinfo_async_start(void *, const char *, const char *, const struct addrinfo *, void *, void *);

static void note(const char *what, const char *which)
{
    char line[1200];
    const char *file = getenv("WATCH_LOG");
    int length = snprintf(line, sizeof(line), "%s\t%.1000s\t%s\n", what, which ? which : "", getprogname());
    if (!file || length <= 0)
        return;
    int out = open(file, O_WRONLY | O_APPEND | O_CREAT | O_CLOEXEC, 0600);
    if (out < 0)
        return;
    (void)!write(out, line, length < (int)sizeof(line) ? length : (int)sizeof(line) - 1);
    close(out);
}

/// The arguments stand behind the program: what a curl was asked for can only be seen there.
static void note_program(const char *path, char *const arguments[])
{
    char line[1000];
    int length = snprintf(line, sizeof(line), "%s", path ? path : "");
    for (int i = 1; arguments && arguments[0] && arguments[i] && length >= 0 && length < (int)sizeof(line); i++)
        length += snprintf(line + length, sizeof(line) - length, " %s", arguments[i]);
    for (char *at = line; *at; at++)
        if (*at == '\n' || *at == '\t' || *at == '\r')
            *at = ' ';
    note("program", line);
}

static void note_address(const struct sockaddr *address)
{
    char text[INET6_ADDRSTRLEN], line[INET6_ADDRSTRLEN + 16];
    if (!address)
        return;
    if (address->sa_family == AF_INET) {
        const struct sockaddr_in *in = (const struct sockaddr_in *)address;
        inet_ntop(AF_INET, &in->sin_addr, text, sizeof(text));
        snprintf(line, sizeof(line), "%s port %d", text, ntohs(in->sin_port));
    } else if (address->sa_family == AF_INET6) {
        const struct sockaddr_in6 *in = (const struct sockaddr_in6 *)address;
        inet_ntop(AF_INET6, &in->sin6_addr, text, sizeof(text));
        snprintf(line, sizeof(line), "%s port %d", text, ntohs(in->sin6_port));
    } else {
        return;
    }
    note("address", line);
}

static int our_connect(int fd, const struct sockaddr *address, socklen_t length)
{
    note_address(address);
    return connect(fd, address, length);
}
INSTEAD(our_connect, connect);

static int our_connect_without_cancel(int fd, const struct sockaddr *address, socklen_t length)
{
    note_address(address);
    return connect_without_cancel(fd, address, length);
}
INSTEAD(our_connect_without_cancel, connect_without_cancel);

static int our_connectx(int fd, const sa_endpoints_t *ends, sae_associd_t associated, unsigned int flags, const struct iovec *parts, unsigned int count, size_t *sent, sae_connid_t *connection)
{
    note_address(ends ? ends->sae_dstaddr : NULL);
    return connectx(fd, ends, associated, flags, parts, count, sent, connection);
}
INSTEAD(our_connectx, connectx);

static ssize_t our_sendto(int fd, const void *data, size_t size, int flags, const struct sockaddr *address, socklen_t length)
{
    note_address(address);
    return sendto(fd, data, size, flags, address, length);
}
INSTEAD(our_sendto, sendto);

static ssize_t our_sendto_without_cancel(int fd, const void *data, size_t size, int flags, const struct sockaddr *address, socklen_t length)
{
    note_address(address);
    return sendto_without_cancel(fd, data, size, flags, address, length);
}
INSTEAD(our_sendto_without_cancel, sendto_without_cancel);

static ssize_t our_sendmsg(int fd, const struct msghdr *message, int flags)
{
    note_address(message ? message->msg_name : NULL);
    return sendmsg(fd, message, flags);
}
INSTEAD(our_sendmsg, sendmsg);

static ssize_t our_sendmsg_without_cancel(int fd, const struct msghdr *message, int flags)
{
    note_address(message ? message->msg_name : NULL);
    return sendmsg_without_cancel(fd, message, flags);
}
INSTEAD(our_sendmsg_without_cancel, sendmsg_without_cancel);

static ssize_t our_sendmsg_x(int fd, const struct msghdr_x *messages, u_int count, int flags)
{
    for (u_int i = 0; messages && i < count; i++)
        note_address(messages[i].message.msg_name);
    return sendmsg_x(fd, messages, count, flags);
}
INSTEAD(our_sendmsg_x, sendmsg_x);

static int our_getaddrinfo(const char *name, const char *service, const struct addrinfo *hints, struct addrinfo **found)
{
    note("name", name);
    return getaddrinfo(name, service, hints, found);
}
INSTEAD(our_getaddrinfo, getaddrinfo);

static int our_getaddrinfo_async_start(void *port, const char *name, const char *service, const struct addrinfo *hints, void *callback, void *context)
{
    note("name", name);
    return getaddrinfo_async_start(port, name, service, hints, callback, context);
}
INSTEAD(our_getaddrinfo_async_start, getaddrinfo_async_start);

static DNSServiceErrorType our_get_addr_info(DNSServiceRef *service, DNSServiceFlags flags, uint32_t interface, DNSServiceProtocol protocol, const char *name, DNSServiceGetAddrInfoReply callback, void *context)
{
    note("name", name);
    return DNSServiceGetAddrInfo(service, flags, interface, protocol, name, callback, context);
}
INSTEAD(our_get_addr_info, DNSServiceGetAddrInfo);

typedef struct Question {
    DNSServiceQueryRecordReply callback;
    void *context;
} Question;

/// Writes down which address belongs to a name, and hands the answer on. A question can be answered many times, so it is
/// never freed.
static void DNSSD_API our_reply(DNSServiceRef service, DNSServiceFlags flags, uint32_t interface, DNSServiceErrorType error, const char *name, uint16_t type, uint16_t class, uint16_t size, const void *data, uint32_t ttl, void *context)
{
    const Question *question = context;
    char text[INET6_ADDRSTRLEN], line[1100];
    int family = type == 1 && size == 4 ? AF_INET : type == 28 && size == 16 ? AF_INET6 : 0;
    if (!error && family && inet_ntop(family, data, text, sizeof(text))) {
        snprintf(line, sizeof(line), "%s %.1000s", text, name);
        note("answer", line);
    }
    question->callback(service, flags, interface, error, name, type, class, size, data, ttl, question->context);
}

static Question *question_of(DNSServiceQueryRecordReply callback, void *context)
{
    Question *question = malloc(sizeof(*question));
    if (!question)
        abort();
    *question = (Question) { callback, context };
    return question;
}

static DNSServiceErrorType our_query_record(DNSServiceRef *service, DNSServiceFlags flags, uint32_t interface, const char *name, uint16_t type, uint16_t class, DNSServiceQueryRecordReply callback, void *context)
{
    note("name", name);
    return DNSServiceQueryRecord(service, flags, interface, name, type, class, our_reply, question_of(callback, context));
}
INSTEAD(our_query_record, DNSServiceQueryRecord);

typedef DNSServiceErrorType QueryWithAttribute(DNSServiceRef *service, DNSServiceFlags flags, uint32_t interface, const char *name, uint16_t type, uint16_t class, const void *attribute, DNSServiceQueryRecordReply callback, void *context);

static QueryWithAttribute *query_with_attribute;

static DNSServiceErrorType our_query_with_attribute(DNSServiceRef *service, DNSServiceFlags flags, uint32_t interface, const char *name, uint16_t type, uint16_t class, const void *attribute, DNSServiceQueryRecordReply callback, void *context)
{
    note("name", name);
    return query_with_attribute(service, flags, interface, name, type, class, attribute, our_reply, question_of(callback, context));
}

/// A function that a program looks up by its name goes past the table of dyld, so it gets ours here.
static void *our_dlsym(void *handle, const char *symbol)
{
    static const struct {
        const char *name;
        void *function;
    } ours[] = {
        { "getaddrinfo", (void *)our_getaddrinfo },
        { "getaddrinfo_async_start", (void *)our_getaddrinfo_async_start },
        { "DNSServiceGetAddrInfo", (void *)our_get_addr_info },
        { "DNSServiceQueryRecord", (void *)our_query_record },
        { "connectx", (void *)our_connectx },
        { "sendmsg_x", (void *)our_sendmsg_x },
    };
    void *found = dlsym(handle, symbol);
    if (found && symbol && !strcmp(symbol, "DNSServiceQueryRecordWithAttribute")) {
        query_with_attribute = (QueryWithAttribute *)found;
        return (void *)our_query_with_attribute;
    }
    for (size_t i = 0; found && symbol && i < sizeof(ours) / sizeof(ours[0]); i++)
        if (!strcmp(symbol, ours[i].name))
            return ours[i].function;
    return found;
}
INSTEAD(our_dlsym, dlsym);

static int our_posix_spawn(pid_t *pid, const char *path, const posix_spawn_file_actions_t *actions, const posix_spawnattr_t *attributes, char *const arguments[], char *const environment[])
{
    note_program(path, arguments);
    return posix_spawn(pid, path, actions, attributes, arguments, environment);
}
INSTEAD(our_posix_spawn, posix_spawn);

static int our_posix_spawnp(pid_t *pid, const char *file, const posix_spawn_file_actions_t *actions, const posix_spawnattr_t *attributes, char *const arguments[], char *const environment[])
{
    note_program(file, arguments);
    return posix_spawnp(pid, file, actions, attributes, arguments, environment);
}
INSTEAD(our_posix_spawnp, posix_spawnp);

static int our_execve(const char *path, char *const arguments[], char *const environment[])
{
    note_program(path, arguments);
    return execve(path, arguments, environment);
}
INSTEAD(our_execve, execve);

__attribute__((constructor)) static void begin(void)
{
    note("loaded", "");
}
