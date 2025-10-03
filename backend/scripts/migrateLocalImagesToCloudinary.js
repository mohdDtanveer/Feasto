#!/usr/bin/env node
import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import url from "url";
import mongoose from "mongoose";
import foodModel from "../models/foodModel.js";
import { connectDB } from "../config/db.js";
import { uploadBufferToCloudinary } from "../utils/cloudinaryUpload.js";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, "../uploads");

async function migrate() {
  await connectDB();

  const foods = await foodModel.find({ imagePublicId: { $in: [null, ""] } });

  console.log(`Found ${foods.length} food records with local images.`);

  for (const food of foods) {
    if (!food.image || food.image.startsWith("http")) {
      continue;
    }

    const filePath = path.join(uploadsDir, food.image);

    try {
      const fileBuffer = await fs.readFile(filePath);
      const uploadResult = await uploadBufferToCloudinary(fileBuffer, {
        public_id: path.parse(food.image).name,
      });

      food.image = uploadResult.secure_url;
      food.imagePublicId = uploadResult.public_id;
      await food.save();

      await fs.unlink(filePath);
      console.log(`Migrated ${food.name} -> ${food.imagePublicId}`);
    } catch (error) {
      console.error(`Failed to migrate ${food.image}:`, error.message);
    }
  }

  console.log("Migration complete.");
  await mongoose.connection.close();
}

migrate().catch((error) => {
  console.error("Migration error:", error);
  process.exit(1);
});
