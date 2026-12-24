import * as os from "qjs:os";
import { work } from "./checks.mjs";

os.Worker.parent.onmessage = event => {
  os.Worker.parent.onmessage = null;
  os.Worker.parent.postMessage(work(event.data));
};
