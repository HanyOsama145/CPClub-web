// Emails sent to people who register through the Join form.
//   registrationEmail → sent automatically after they submit (Level 0 gets the
//                       payment steps; Level 1/2 are told to qualify first)
//   passedEmail       → sent by an admin once a Level 1/2 applicant passes
// Email clients need inline styles and table layout, so the markup is old-school.

const SITE = "https://cpclub.dev";
const PAY_IMG = `${SITE}/email/pay-invoices.png`;

// WhatsApp community invite link (chat.whatsapp.com/...). Leave empty to hide the section.
export const WHATSAPP_URL = "https://chat.whatsapp.com/JdHXtPAjj3L1ax2RjxE8Lq";

export const FEE_EGP = "2,000";

const LEVEL_NAME: Record<string, string> = {
  "0": "Level 0 (Newcomer)",
  "1": "Level 1 (Intermediate)",
  "2": "Level 2 (Advanced)",
};
const PARTICIPATION: Record<string, string> = { new: "New participant", returning: "Returning participant" };

function esc(s: string) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

const label = (t: string) =>
  `<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6B7280;margin:0 0 8px">${t}</div>`;
const section = (title: string, body: string) =>
  `<tr><td style="padding:18px 0 0;border-top:1px solid #ECEBEA">${label(title)}${body}</td></tr><tr><td style="height:18px"></td></tr>`;

const feeBox = (text: string) =>
  `<div style="background:#FFF4E5;border:1px solid #FFD9A8;border-radius:10px;padding:12px 14px;color:#8A4B08;font-size:14px;line-height:1.55"><b style="font-size:16px">${FEE_EGP} EGP</b> ${text}</div>`;

const detailsTable = (rows: [string, string][]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.7">${rows
    .map(([k, v]) => `<tr><td style="color:#6B7280;padding-right:18px">${k}</td><td style="color:#0B0C0B">${esc(v)}</td></tr>`)
    .join("")}</table>`;

function paySteps(when: string) {
  return `<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.7;color:#0B0C0B">
    <li>Log in to the AAST student portal.</li>
    <li>Press <b>Invoices</b>.</li>
  </ol>
  <img src="${PAY_IMG}" width="520" alt="In the AAST student portal, press the Invoices tile" style="display:block;width:100%;max-width:520px;height:auto;border-radius:10px;border:1px solid #ECEBEA;margin:12px 0">
  <ol start="3" style="margin:0;padding-left:20px;font-size:14px;line-height:1.7;color:#0B0C0B">
    <li>The invoice will show up there within 2 to 3 days ${when}. Open it and pay it from there.</li>
  </ol>`;
}

function whatsapp(text: string) {
  if (!WHATSAPP_URL) return "";
  return section(
    "Join the community",
    `<div style="background:#E9F8EF;border:1px solid #BDE8CD;border-radius:10px;padding:12px 14px;font-size:14px;line-height:1.55;color:#14532D">${text}
      <div style="margin-top:10px"><a href="${WHATSAPP_URL}" style="display:inline-block;background:#25D366;color:#ffffff;text-decoration:none;font-weight:700;padding:9px 16px;border-radius:8px">Join the WhatsApp group</a></div></div>`
  );
}

function shell(greeting: string, intro: string, sections: string, signoff: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F2F0EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0B0C0B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F0EF;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
  <tr><td style="background:#161B39;padding:22px 28px;color:#F2F0EF;font-size:24px;font-weight:900;letter-spacing:-.02em">CPClub<span style="color:#F85858">.</span></td></tr>
  <tr><td style="padding:26px 28px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="font-size:15px;line-height:1.65;padding-bottom:6px">${greeting}</td></tr>
      <tr><td style="font-size:15px;line-height:1.65;padding-bottom:20px">${intro}</td></tr>
      ${sections}
      <tr><td style="padding:18px 0 22px;border-top:1px solid #ECEBEA;font-size:14px;line-height:1.65">
        Questions? Reply to this email or write to <a href="mailto:cpclub@aast.edu" style="color:#0071BC">cpclub@aast.edu</a>.
        <div style="margin-top:14px;color:#6B7280">${signoff}<br>The CPClub team</div>
      </td></tr>
    </table>
  </td></tr>
</table>
<div style="font-size:12px;color:#9CA3AF;margin-top:14px">Competitive Programming Club · AAST Alexandria</div>
</td></tr></table></body></html>`;
}

export function registrationEmail(p: { name: string; level: string; participation: string }) {
  const lv = LEVEL_NAME[p.level] || `Level ${p.level}`;
  const details = section("Your registration", detailsTable([["Level", lv], ["Participation", PARTICIPATION[p.participation] || p.participation]]));
  const hi = `Hi ${esc(firstName(p.name))},`;
  const subject = "Your CPClub registration is recorded";

  if (p.level === "0") {
    const html = shell(
      hi,
      "Thanks for registering with the Competitive Programming Club. Your registration is recorded.",
      details +
        section("Registration fee", feeBox("for the full term, paid through the AAST student portal.")) +
        section("How to pay", paySteps("of registering")) +
        whatsapp("Announcements, session updates and help from other members happen in our WhatsApp community."),
      "See you soon,"
    );
    const text = `${hi}

Thanks for registering with the Competitive Programming Club. Your registration is recorded.

Level: ${lv}
Participation: ${PARTICIPATION[p.participation] || p.participation}

Registration fee: ${FEE_EGP} EGP for the full term, paid through the AAST student portal.

How to pay:
1. Log in to the AAST student portal.
2. Press "Invoices".
3. The invoice will show up there within 2 to 3 days of registering. Open it and pay it from there.
${WHATSAPP_URL ? `\nJoin our WhatsApp community: ${WHATSAPP_URL}\n` : ""}
Questions? Reply to this email or write to cpclub@aast.edu.

See you soon,
The CPClub team`;
    return { subject, html, text };
  }

  const lvShort = `Level ${esc(p.level)}`;
  const html = shell(
    hi,
    "Thanks for applying to the Competitive Programming Club. Your registration is recorded.",
    details +
      section("Qualification contest", `<div style="font-size:14px;line-height:1.65">${lvShort} starts with a short qualification contest to make sure the level fits you. We'll email you the date and the contest link soon.</div>`) +
      section("Registration fee", feeBox("for the full term, only after you pass. You don't need to pay anything now.")) +
      whatsapp("Contest announcements and updates happen in our WhatsApp community."),
    "Good luck,"
  );
  const text = `${hi}

Thanks for applying to the Competitive Programming Club. Your registration is recorded.

Level: ${lv}
Participation: ${PARTICIPATION[p.participation] || p.participation}

Qualification contest: Level ${p.level} starts with a short qualification contest to make sure the level fits you. We'll email you the date and the contest link soon.

Registration fee: ${FEE_EGP} EGP for the full term, only after you pass. You don't need to pay anything now.
${WHATSAPP_URL ? `\nJoin our WhatsApp community: ${WHATSAPP_URL}\n` : ""}
Questions? Reply to this email or write to cpclub@aast.edu.

Good luck,
The CPClub team`;
  return { subject, html, text };
}

export function passedEmail(p: { name: string; level: string }) {
  const hi = `Hi ${esc(firstName(p.name))},`;
  const subject = `You passed, welcome to CPClub Level ${p.level}`;
  const html = shell(
    hi,
    `Congratulations, you passed the qualification contest. Your place in Level ${esc(p.level)} is ready.`,
    section("Registration fee", feeBox("for the full term, paid through the AAST student portal.")) +
      section("How to pay", paySteps("of this email")),
    "See you soon,"
  );
  const text = `${hi}

Congratulations, you passed the qualification contest. Your place in Level ${p.level} is ready.

Registration fee: ${FEE_EGP} EGP for the full term, paid through the AAST student portal.

How to pay:
1. Log in to the AAST student portal.
2. Press "Invoices".
3. The invoice will show up there within 2 to 3 days of this email. Open it and pay it from there.

Questions? Reply to this email or write to cpclub@aast.edu.

See you soon,
The CPClub team`;
  return { subject, html, text };
}
