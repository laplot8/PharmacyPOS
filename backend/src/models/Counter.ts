import { Schema, model } from 'mongoose';

interface CounterDoc {
  _id: string; // sequence name, e.g. "invoice", "purchase", "sale_return"
  seq: number;
}

const counterSchema = new Schema<CounterDoc>({ _id: String, seq: { type: Number, default: 0 } });

const Counter = model<CounterDoc>('Counter', counterSchema);

/** Atomically increments and returns the next number for a named sequence — race-safe under concurrent POS terminals. */
export async function nextSequence(name: string): Promise<number> {
  const doc = await Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
}

export async function nextFormattedNumber(name: string, prefix: string, pad = 6): Promise<string> {
  const seq = await nextSequence(name);
  return `${prefix}${String(seq).padStart(pad, '0')}`;
}
