let failures = 0;

/** Records a failure; on GitHub it also becomes an annotation, readable without opening the log. */
function fail(message) {
  failures++;
  console.log(`FAIL ${message}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e::${message.replace(/%/g, "%25").replace(/\r?\n/g, "%0A")}`);
}

/**
 * Checks a condition. One that reads the page is passed as a function and retried for a while: the UI
 * updates shortly *after* a click or a load, so a single immediate look would depend on the machine's speed.
 */
export async function check(name, condition) {
  const deadline = Date.now() + 5000;
  let ok = typeof condition === "function" ? await condition() : condition;
  while (!ok && typeof condition === "function" && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    ok = await condition();
  }
  if (ok) console.log(`PASS ${name}`);
  else fail(name);
}

/** For an error that stopped the script. */
export function crashed(err) {
  fail(err?.stack ?? String(err));
}

export const exitCode = () => (failures > 0 ? 1 : 0);
