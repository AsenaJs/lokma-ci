process.once("message", ({ question }: any) => {
  process.send!({ answer: question.length, given: process.argv[2] });
  process.exitCode = 6;
  process.disconnect();
});
