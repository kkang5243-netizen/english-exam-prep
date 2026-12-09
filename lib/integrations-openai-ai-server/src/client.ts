import OpenAI from "openai";
import { openaiOptions } from "./config";

export const openai = new OpenAI(openaiOptions);
