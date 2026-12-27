// Claims n8n's owner account on first boot, from the credentials ECS fills from Secrets Manager.
// Until an owner exists, n8n offers its setup screen to whoever opens the editor first, and that
// person becomes the admin, with every credential. Does nothing once an owner exists. Prints
// nothing secret.

const base = "http://127.0.0.1:5678";
const email = process.env.N8N_OWNER_EMAIL?.trim();
const password = process.env.N8N_OWNER_PASSWORD?.trim();
if (!email || !password) {
  console.error("N8N_OWNER_EMAIL and N8N_OWNER_PASSWORD aren't set; check the task's secrets");
  process.exit(1);
}

const settings = await fetch(`${base}/rest/settings`).then((r) => r.json());
if (!settings.data?.userManagement?.showSetupOnFirstLoad) {
  console.log("n8n owner already set up");
  process.exit(0);
}

const response = await fetch(`${base}/rest/owner/setup`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email, password, firstName: "LendLoop", lastName: "Owner" }),
});
if (!response.ok) {
  console.error(`n8n refused the owner setup: HTTP ${response.status}`);
  process.exit(1);
}
console.log("n8n owner set up");
