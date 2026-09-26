import { Schema, model, Types } from 'mongoose';

interface CounterDoc {
  organizationId: Types.ObjectId;
  name: string; // sequence name, e.g. "invoice", "purchase", "sale_return"
  seq: number;
}

const counterSchema = new Schema<CounterDoc>({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  name: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

counterSchema.index({ organizationId: 1, name: 1 }, { unique: true });

const Counter = model<CounterDoc>('Counter', counterSchema);

/** Atomically increments and returns the next number for a named sequence per organization. */
export async function nextSequence(name: string, organizationId: Types.ObjectId | string): Promise<number> {
  const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
  const doc = await Counter.findOneAndUpdate(
    { organizationId: orgId, name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return doc.seq;
}

export async function nextFormattedNumber(name: string, prefix: string, organizationId: Types.ObjectId | string, pad = 6): Promise<string> {
  const seq = await nextSequence(name, organizationId);
  return `${prefix}${String(seq).padStart(pad, '0')}`;
}
