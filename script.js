const STORAGE_KEYS = {
  users: "everwell.users",
  session: "everwell.session"
};

const services = [
  { id: "primary-care", name: "Primary care", description: "Everyday health, check-ups and a familiar face to turn to.", icon: "✳", doctors: ["Dr. Maya Chen", "Dr. James Wilson"] },
  { id: "mental-wellness", name: "Mental wellness", description: "A thoughtful space to talk, reset and find your balance.", icon: "☼", doctors: ["Dr. Aisha Patel", "Dr. Elena Brooks"] },
  { id: "heart-health", name: "Heart health", description: "Expert guidance to keep your heart and whole self thriving.", icon: "♡", doctors: ["Dr. Noah Williams", "Dr. Maya Chen"] },
  { id: "family-care", name: "Family care", description: "Support for every age and every stage of your family's life.", icon: "⌂", doctors: ["Dr. James Wilson", "Dr. Aisha Patel"] }
];

const getStored = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

const setStored = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const currentUser = () => getStored(STORAGE_KEYS.session, null);
let appointments = [];

async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return {
    salt: Array.from(salt, (byte) => byte.toString(16).padStart(2, "0")).join(""),
    passwordHash: Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("")
  };
}

async function verifyPassword(password, user) {
  const salt = new Uint8Array(user.salt.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
  return (await hashPassword(password, salt)).passwordHash === user.passwordHash;
}

const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function renderServices() {
  const list = document.querySelector("#service-list");
  const select = document.querySelector("#service-select");
  services.forEach((service) => {
    const card = makeElement("article", "service-card");
    card.append(makeElement("span", "service-icon", service.icon));
    card.append(makeElement("h3", "", service.name));
    card.append(makeElement("p", "", service.description));
    const link = makeElement("button", "service-link", "Find a time →");
    link.type = "button";
    link.addEventListener("click", () => {
      select.value = service.id;
      renderDoctors();
      document.querySelector("#booking").scrollIntoView({ behavior: "smooth" });
    });
    card.append(link);
    list.append(card);

    const option = makeElement("option", "", service.name);
    option.value = service.id;
    select.append(option);
  });
  renderDoctors();
}

function renderDoctors() {
  const service = services.find((item) => item.id === document.querySelector("#service-select").value) || services[0];
  const select = document.querySelector("#doctor-select");
  select.replaceChildren();
  service.doctors.forEach((doctor) => {
    const option = makeElement("option", "", doctor);
    option.value = doctor;
    select.append(option);
  });
}

function setAccountTab(tab) {
  const accountCard = document.querySelector("#account-card");
  accountCard.replaceChildren();
  const tabs = makeElement("div", "account-tabs");
  tabs.setAttribute("role", "tablist");
  const form = makeElement("form", "account-form");
  form.id = "account-form";
  const fields = makeElement("div", "account-fields");
  const nameLabel = makeElement("label", "", "Your name");
  nameLabel.htmlFor = "account-name";
  const nameInput = document.createElement("input");
  nameInput.id = "account-name";
  nameInput.name = "name";
  nameInput.autocomplete = "name";
  nameInput.required = true;
  const emailLabel = makeElement("label", "", "Email address");
  emailLabel.htmlFor = "account-email";
  const emailInput = document.createElement("input");
  emailInput.id = "account-email";
  emailInput.name = "email";
  emailInput.type = "email";
  emailInput.autocomplete = "email";
  emailInput.required = true;
  const passwordLabel = makeElement("label", "", "Password");
  passwordLabel.htmlFor = "account-password";
  const passwordInput = document.createElement("input");
  passwordInput.id = "account-password";
  passwordInput.name = "password";
  passwordInput.type = "password";
  passwordInput.autocomplete = tab === "register" ? "new-password" : "current-password";
  passwordInput.minLength = 6;
  passwordInput.required = true;
  fields.append(nameLabel, nameInput, emailLabel, emailInput);
  if (tab === "register") {
    nameInput.placeholder = "How should we address you?";
  } else {
    nameInput.type = "hidden";
    nameLabel.hidden = true;
  }
  const passwordWrap = makeElement("div");
  passwordWrap.append(passwordLabel, passwordInput);
  fields.append(passwordWrap);
  const error = makeElement("p", "account-error");
  error.id = "account-error";
  error.setAttribute("role", "alert");
  const submit = makeElement("button", "button button-dark", tab === "register" ? "Create your account →" : "Sign in →");
  submit.type = "submit";
  const tabNames = [{ id: "login", label: "Sign in" }, { id: "register", label: "Create an account" }];
  tabNames.forEach(({ id, label }) => {
    const button = makeElement("button", "account-tab", label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(tab === id));
    button.addEventListener("click", () => setAccountTab(id));
    tabs.append(button);
  });
  form.append(fields, error, submit);
  accountCard.append(tabs, form);
  form.addEventListener("submit", handleAccountSubmit);
}

function renderAccount() {
  const accountCard = document.querySelector("#account-card");
  const user = currentUser();
  if (!user) {
    setAccountTab("login");
    return;
  }
  accountCard.replaceChildren();
  const signedIn = makeElement("div", "signed-in");
  const welcome = makeElement("div");
  welcome.append(makeElement("h3", "", `Welcome back, ${user.name}`));
  welcome.append(makeElement("p", "", `Signed in as ${user.email}`));
  const logout = makeElement("button", "text-button", "Sign out");
  logout.type = "button";
  logout.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEYS.session);
    renderAccount();
    renderAppointments();
    showToast("You have signed out.");
  });
  signedIn.append(welcome, logout);
  accountCard.append(signedIn);
}

async function handleAccountSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const email = String(data.get("email")).trim().toLowerCase();
  const password = String(data.get("password"));
  const tab = form.closest(".account-card").querySelector('[aria-selected="true"]').textContent;
  const users = getStored(STORAGE_KEYS.users, []);
  let user;

  if (tab === "Create an account") {
    const name = String(data.get("name")).trim();
    if (!name) {
      document.querySelector("#account-error").textContent = "Please enter your name.";
      return;
    }
    if (users.some((item) => item.email === email)) {
      document.querySelector("#account-error").textContent = "An account with this email already exists. Please sign in.";
      return;
    }
    user = { name, email, ...await hashPassword(password) };
    users.push(user);
    setStored(STORAGE_KEYS.users, users);
  } else {
    const account = users.find((item) => item.email === email);
    if (!account || !await verifyPassword(password, account)) {
      document.querySelector("#account-error").textContent = "Those details don't match an account. Check them and try again.";
      return;
    }
    user = account;
  }
  setStored(STORAGE_KEYS.session, { name: user.name, email: user.email });
  renderAccount();
  renderAppointments();
  showToast(tab === "Create an account" ? "Your account is ready. Welcome to Everwell!" : "You're signed in.");
}

function handleBooking(event) {
  event.preventDefault();
  const user = currentUser();
  const message = document.querySelector("#booking-message");
  if (!user) {
    message.textContent = "Please create an account or sign in before requesting an appointment.";
    document.querySelector("#account").scrollIntoView({ behavior: "smooth" });
    document.querySelector("#account-email").focus({ preventScroll: true });
    return;
  }
  const form = event.currentTarget;
  const data = new FormData(form);
  const date = new Date(String(data.get("date")));
  if (Number.isNaN(date.getTime()) || date <= new Date()) {
    message.textContent = "Choose a date and time in the future.";
    return;
  }
  const service = services.find((item) => item.id === data.get("service"));
  appointments.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    email: user.email,
    service: service.name,
    doctor: String(data.get("doctor")),
    date: date.toISOString(),
    note: String(data.get("note")).trim(),
    status: "Requested"
  });
  form.reset();
  renderDoctors();
  message.textContent = "";
  renderAppointments();
  showToast("Appointment request added to your visits.");
}

function renderAppointments() {
  const list = document.querySelector("#appointment-list");
  list.replaceChildren();
  const user = currentUser();
  if (!user) {
    list.append(makeElement("div", "appointment-empty", "Sign in to see and manage your appointments."));
    return;
  }
  const userAppointments = appointments
    .filter((appointment) => appointment.email === user.email)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!userAppointments.length) {
    list.append(makeElement("div", "appointment-empty", "No appointments yet. When you book a visit, it will show up here."));
    return;
  }

  userAppointments.forEach((appointment) => {
    const date = new Date(appointment.date);
    const item = makeElement("article", "appointment-item");
    const dateTile = makeElement("div", "date-tile");
    dateTile.append(makeElement("strong", "", new Intl.DateTimeFormat(undefined, { day: "2-digit" }).format(date)));
    dateTile.append(makeElement("span", "", new Intl.DateTimeFormat(undefined, { month: "short" }).format(date)));
    const details = makeElement("div", "appointment-details");
    details.append(makeElement("h3", "", appointment.service));
    details.append(makeElement("p", "", `${appointment.doctor} · ${new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date)}`));
    if (appointment.note) details.append(makeElement("p", "appointment-note", appointment.note));
    const actions = makeElement("div", "appointment-actions");
    actions.append(makeElement("span", "status-badge", appointment.status));
    const cancel = makeElement("button", "cancel-button", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", () => cancelAppointment(appointment.id));
    actions.append(cancel);
    item.append(dateTile, details, actions);
    list.append(item);
  });
}

function cancelAppointment(id) {
  appointments = appointments.filter((appointment) => appointment.id !== id);
  renderAppointments();
  showToast("Appointment removed from your list.");
}

let toastTimeout;
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3000);
}

function initialize() {
  document.querySelector("#current-year").textContent = String(new Date().getFullYear());
  document.querySelector("#service-select").addEventListener("change", renderDoctors);
  document.querySelector("#appointment-form").addEventListener("submit", handleBooking);
  document.querySelector("#appointment-date").min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  document.querySelector("#account-link").addEventListener("click", () => {
    document.querySelector("#account").scrollIntoView({ behavior: "smooth" });
  });
  renderServices();
  renderAccount();
  renderAppointments();
}

initialize();
