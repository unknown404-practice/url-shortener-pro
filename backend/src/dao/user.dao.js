import { User } from "../models/user.model.js";

export async function findUserByEmail(email) {
  return User.findOne({ email: email.toLowerCase().trim() });
}

export async function findUserByEmailWithPassword(email) {
  return User.findOne({ email: email.toLowerCase().trim() }).select("+password");
}

export async function findUserById(id) {
  return User.findById(id);
}

export async function createUser({ name, email, password }) {
  return User.create({ name, email, password });
}
