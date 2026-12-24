declare const self: Worker;
postMessage(["ready", self.name, process.env.GIVEN, Bun.isMainThread]);
self.onmessage = ({ data }) => {
  if (data.map) postMessage([data.map.get("a").getTime(), [...data.set][0] === 1n, data.bytes.join()]);
  else if (data.moved) postMessage(data.moved.byteLength);
  else if (data.shared) {
    Atomics.store(data.shared, 0, 42);
    postMessage("stored");
  } else throw new Error("in the worker");
};
