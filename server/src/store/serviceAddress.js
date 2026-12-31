import { z } from 'zod';
import { serviceAddressError } from '../shared/serviceAddress.mjs';

const part = z.string().trim().min(1).max(120);
export const serviceAddress = z.object({
  house: part, street: part, area: part, city: part, state: part, pin: part,
  landmark: z.string().trim().max(120).default('')
}).strict().refine(address => !serviceAddressError(address), 'Check the service address.');
