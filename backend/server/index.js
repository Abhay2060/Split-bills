import express from "express";
import "dotenv/config";
import cors from "cors";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { randomBytes, randomUUID } from "node:crypto";
import { calculateBalances, splitEvenly, suggestRepayments } from "./domain.js";
import { GroupModel, UserModel } from "./models.js";

const app = express();
app.use(cors());
app.use(express.json());

const configuredSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && (!configuredSecret || Buffer.byteLength(configuredSecret) < 32)) {
  throw new Error("Production requires JWT_SECRET with at least 32 bytes.");
}
const JWT_SECRET = configuredSecret || randomBytes(32).toString("hex");
if (!configuredSecret && process.env.NODE_ENV !== "production") console.warn("JWT_SECRET is unset; using a random process-local secret for development/test only.");

const seedUsers = [
  { userId: "user-ava", name: "Ava Patel", password: "ava-demo-2026" },
  { userId: "user-ben", name: "Ben Carter", password: "ben-demo-2026" },
  { userId: "user-chloe", name: "Chloe Nguyen", password: "chloe-demo-2026" },
];
const publicUser = user => ({ id: user.userId, name: user.name });
const member = (group, id) => group.memberIds.includes(id);
const getGroup = id => mongoose.isValidObjectId(id) ? GroupModel.findById(id) : Promise.resolve(null);

async function auth(req, res, next) {
  const match = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return res.status(401).json({ message: "Authentication required." });
  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    if (typeof payload.sub !== "string" || !await UserModel.exists({ userId: payload.sub })) return res.status(401).json({ message: "Invalid or expired token." });
    req.userId = payload.sub;
    return next();
  } catch { return res.status(401).json({ message: "Invalid or expired token." }); }
}

function groupMembers(group, users) {
  const byId = new Map(users.map(user => [user.userId, publicUser(user)]));
  return group.memberIds.map(id => byId.get(id)).filter(Boolean);
}
function groupSummary(group, users) {
  return { id: String(group._id), name: group.name, members: groupMembers(group, users), createdAt: group.expenses[0]?.createdAt || null };
}
async function usersFor(ids) { return UserModel.find({ userId: { $in: ids } }).lean(); }

app.post("/api/auth/login", async (req, res) => {
  const { userId, password } = req.body || {};
  const user = await UserModel.findOne({ userId, password }).lean();
  if (!user) return res.status(401).json({ message: "Invalid user ID or password." });
  const token = jwt.sign({}, JWT_SECRET, { subject: user.userId, expiresIn: "8h" });
  return res.json({ token, user: publicUser(user) });
});

app.get("/api/users", auth, async (_req, res) => {
  const users = await UserModel.find().sort({ userId: 1 }).lean();
  return res.json(users.map(publicUser));
});

app.post("/api/groups", auth, async (req, res) => {
  const { name, memberIds } = req.body || {};
  if (typeof name !== "string" || !name.trim()) return res.status(400).json({ message: "Group name is required." });
  if (!Array.isArray(memberIds) || memberIds.some(id => typeof id !== "string")) return res.status(400).json({ message: "memberIds must be an array of user IDs." });
  if (new Set(memberIds).size !== memberIds.length) return res.status(400).json({ message: "Duplicate member IDs are not allowed." });
  const foundUsers = await usersFor(memberIds);
  if (foundUsers.length !== memberIds.length) return res.status(400).json({ message: "One or more member IDs are invalid." });
  const allMembers = [...new Set([req.userId, ...memberIds])];
  if (allMembers.length < 2) return res.status(400).json({ message: "A group must have at least two unique members, including you." });
  const group = await GroupModel.create({ name: name.trim(), memberIds: allMembers });
  const users = await usersFor(allMembers);
  return res.status(201).json(groupSummary(group, users));
});

app.get("/api/groups", auth, async (req, res) => {
  const groups = await GroupModel.find({ memberIds: req.userId }).sort({ createdAt: -1 });
  const ids = [...new Set(groups.flatMap(group => group.memberIds))];
  const users = await usersFor(ids);
  return res.json(groups.map(group => groupSummary(group, users)));
});

app.get("/api/groups/:id", auth, async (req, res) => {
  const group = await getGroup(req.params.id);
  if (!group) return res.status(404).json({ message: "Group not found." });
  if (!member(group, req.userId)) return res.status(403).json({ message: "You are not a member of this group." });
  const balances = calculateBalances(group.memberIds, group.expenses, group.settlements);
  const users = await usersFor(group.memberIds);
  const expenses = [...group.expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.sequence - a.sequence).map(item => {
    const { sequence, ...expense } = item.toObject();
    return expense;
  });
  const settlements = [...group.settlements].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.sequence - a.sequence).map(item => {
    const { sequence, ...settlement } = item.toObject();
    return settlement;
  });
  return res.json({ id: String(group._id), name: group.name, members: groupMembers(group, users).map(user => ({ ...user, balance: balances[user.id] })), expenses, settlements, suggestions: suggestRepayments(group.memberIds, balances) });
});

app.post("/api/groups/:id/expenses", auth, async (req, res) => {
  const group = await getGroup(req.params.id);
  if (!group) return res.status(404).json({ message: "Group not found." });
  if (!member(group, req.userId)) return res.status(403).json({ message: "You are not a member of this group." });
  const { description, amount, paidBy } = req.body || {};
  if (typeof description !== "string" || !description.trim()) return res.status(400).json({ message: "Expense description is required." });
  if (!Number.isSafeInteger(amount) || amount < 100 || amount > 10_000_000) return res.status(400).json({ message: "Amount must be an integer number of paise from 100 to 10000000." });
  if (typeof paidBy !== "string" || !member(group, paidBy)) return res.status(400).json({ message: "Payer must be a member of this group." });
  const expense = { id: randomUUID(), description: description.trim(), amount, paidBy, createdAt: new Date().toISOString(), shares: splitEvenly(amount, group.memberIds), sequence: group.nextExpenseSequence++ };
  if (expense.shares.reduce((sum, share) => sum + share.amount, 0) !== amount) return res.status(500).json({ message: "Expense split invariant failed." });
  group.expenses.push(expense);
  await group.save();
  const { sequence, ...response } = expense;
  return res.status(201).json(response);
});

app.post("/api/groups/:id/settlements", auth, async (req, res) => {
  const group = await getGroup(req.params.id);
  if (!group) return res.status(404).json({ message: "Group not found." });
  if (!member(group, req.userId)) return res.status(403).json({ message: "You are not a member of this group." });
  const { from, to, amount } = req.body || {};
  if (typeof from !== "string" || typeof to !== "string" || !member(group, from) || !member(group, to) || from === to) return res.status(400).json({ message: "Settlement parties must be distinct group members." });
  if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ message: "Amount must be a positive integer number of paise." });
  const balances = calculateBalances(group.memberIds, group.expenses, group.settlements);
  if (balances[from] >= 0 || balances[to] <= 0 || amount > -balances[from] || amount > balances[to]) return res.status(400).json({ message: "Settlement cannot exceed the existing debt and credit between these members." });
  const settlement = { id: randomUUID(), from, to, amount, createdAt: new Date().toISOString(), sequence: group.nextSettlementSequence++ };
  group.settlements.push(settlement);
  await group.save();
  const { sequence, ...response } = settlement;
  return res.status(201).json(response);
});

app.use((err, _req, res, _next) => {
  if (err?.status === 400 && err.type === "entity.parse.failed") return res.status(400).json({ message: "Request body must contain valid JSON." });
  console.error(err);
  return res.status(500).json({ message: "Unexpected server error." });
});

export async function connectDatabase(uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/splitbills") {
  await mongoose.connect(uri);
  for (const user of seedUsers) await UserModel.updateOne({ userId: user.userId }, { $setOnInsert: user }, { upsert: true });
}
export { app };

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT || 3001);
  connectDatabase().then(() => app.listen(port, () => console.log(`Split Bills API listening on http://localhost:${port}`)))
    .catch(error => { console.error("MongoDB connection failed:", error); process.exit(1); });
}
