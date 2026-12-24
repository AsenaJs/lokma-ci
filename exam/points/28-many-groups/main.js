for (const groups of [254, 255, 1000]) {
  try {
    console.log(groups, new RegExp("(a)|".repeat(groups) + "b").exec("b").length);
  } catch (error) {
    console.log(groups, error.name, error.message);
  }
}
