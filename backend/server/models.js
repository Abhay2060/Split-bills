import mongoose from "mongoose";

const { Schema } = mongoose;
const userSchema = new Schema({ userId: { type: String, required: true, unique: true }, name: { type: String, required: true }, password: { type: String, required: true } }, { timestamps: true });
const shareSchema = new Schema({ userId: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } }, { _id: false });
const expenseSchema = new Schema({ id: { type: String, required: true }, description: { type: String, required: true }, amount: { type: Number, required: true }, paidBy: { type: String, required: true }, createdAt: { type: String, required: true }, shares: { type: [shareSchema], required: true }, sequence: { type: Number, required: true } }, { _id: false });
const settlementSchema = new Schema({ id: { type: String, required: true }, from: { type: String, required: true }, to: { type: String, required: true }, amount: { type: Number, required: true }, createdAt: { type: String, required: true }, sequence: { type: Number, required: true } }, { _id: false });
const groupSchema = new Schema({ name: { type: String, required: true }, memberIds: { type: [String], required: true }, expenses: { type: [expenseSchema], default: [] }, settlements: { type: [settlementSchema], default: [] }, nextExpenseSequence: { type: Number, default: 0 }, nextSettlementSequence: { type: Number, default: 0 } }, { timestamps: true });

export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
export const GroupModel = mongoose.models.Group || mongoose.model("Group", groupSchema);
