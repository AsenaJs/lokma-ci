import { AsenaServerFactory } from "@asenajs/asena";
import { Controller, Middleware, Service } from "@asenajs/asena/decorators";
import { Get, Post } from "@asenajs/asena/decorators/http";
import { Inject } from "@asenajs/asena/decorators/ioc";
import type { ServerLogger } from "@asenajs/asena/logger";
import { type Context, createErgenecoreAdapter, ValidationService } from "@asenajs/ergenecore";
import { z } from "zod";

const CreateUser = z.object({ name: z.string().min(1), age: z.number().int().optional() });

@Service()
class Users {
  private readonly names = ["Ada"];

  public all() {
    return this.names.map((name) => ({ name }));
  }

  public add(name: string) {
    return this.names.push(name);
  }
}

@Middleware({ validator: true })
class CreateUserValidator extends ValidationService {
  public json() {
    return CreateUser;
  }
}

@Controller("/users")
class UserController {
  @Inject(Users)
  private users: Users;

  @Get("/")
  public list(context: Context) {
    return context.send(this.users.all());
  }

  @Get("/:id")
  public one(context: Context) {
    return context.send({ id: context.getParam("id") });
  }

  @Post({ path: "/", validator: CreateUserValidator })
  public async create(context: Context) {
    const body = await context.getBody<z.infer<typeof CreateUser>>();

    return context.send({ created: body.name, count: this.users.add(body.name) }, 201);
  }
}

const quiet = () => {};
const logger: ServerLogger = { info: quiet, profile: quiet, warn: console.warn, error: console.error };
const server = await AsenaServerFactory.create({
  adapter: createErgenecoreAdapter(),
  logger,
  port: Number(process.env.PORT),
  components: [Users, CreateUserValidator, UserController],
});
await server.start();

const ask = async (path: string, body?: string) => {
  const response = await fetch(`http://127.0.0.1:${process.env.PORT}${path}`, body === undefined ? {} : { method: "POST", body, headers: { "content-type": "application/json" } });
  console.log(path, response.status, response.headers.get("content-type"), await response.text());
};
await ask("/users");
await ask("/users", JSON.stringify({ name: "Grace", age: 36 }));
await ask("/users", JSON.stringify({ name: "", age: 1.5 }));
await ask("/users");
await ask("/users/7");
await ask("/nowhere");
process.exit(0);
