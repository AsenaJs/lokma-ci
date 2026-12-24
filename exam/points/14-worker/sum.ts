self.onmessage = ({ data }) => {
  let sum = 0;
  for (let i = 0; i <= 10_000; i++) sum = (sum + i * data) % 1_000_003;
  postMessage(sum);
};
