import * as dotenv from "dotenv";
import * as path from "path";
import { DataSource } from "typeorm";
import * as bcrypt from "bcrypt";
import { nanoid } from "nanoid";
import { Sector } from "./resources/sector/entities/sector.entity";
import { Category } from "./resources/category/entities/category.entity";
import { SubCategory } from "./resources/subcategory/entities/subcategory.entity";
import { Participant } from "./resources/participant/entities/participant.entity";
import { Role } from "./common/role.enum";

dotenv.config({
  path: path.resolve(__dirname, "..", ".env.prod"),
  override: true,
});

const dataSource = new DataSource({
  type: "postgres",
  port: +process.env.POSTGRES_PORT,
  username: process.env.POSTGRES_USERNAME || "user",
  password: process.env.POSTGRES_PASSWORD || "password",
  database: process.env.POSTGRES_NAME || "dbname",
  host: process.env.POSTGRES_HOST || "localhost",
  entities: [
    Sector,
    Category,
    SubCategory,
    Participant,
    path.resolve(__dirname, "..") + "/src/**/*.entity{.ts,.js}",
  ],
  ssl: { rejectUnauthorized: false },
});

interface TaxonomySector {
  sector: string;
  categories: {
    name: string;
    subcategories: string[];
  }[];
}

const taxonomyData: TaxonomySector[] = [
  {
    sector: "Food & Beverage",
    categories: [
      {
        name: "Restaurants & Dining",
        subcategories: [
          "Fine Dining",
          "Fast Food",
          "Casual Dining",
          "Cafes & Bakeries",
          "Buffets",
        ],
      },
      {
        name: "Specialty Food & Drink",
        subcategories: [
          "Desserts & Ice Cream",
          "Juice Bars & Smoothies",
          "Wineries & Breweries",
          "Tea Rooms",
        ],
      },
    ],
  },
  {
    sector: "Retail & Shopping",
    categories: [
      {
        name: "Apparel & Fashion",
        subcategories: [
          "Men's Clothing",
          "Women's Clothing",
          "Kids & Baby Wear",
          "Footwear",
          "Accessories & Jewelry",
        ],
      },
      {
        name: "Electronics & Gadgets",
        subcategories: [
          "Mobile Phones & Accessories",
          "Computers & Laptops",
          "Home Appliances",
          "Audio & Video",
        ],
      },
      {
        name: "Home & Living",
        subcategories: [
          "Furniture",
          "Home Decor",
          "Kitchenware",
          "Bedding & Bath",
        ],
      },
      {
        name: "Beauty & Personal Care",
        subcategories: [
          "Cosmetics",
          "Skincare",
          "Fragrances",
          "Hair Care Products",
        ],
      },
    ],
  },
  {
    sector: "Health & Wellness",
    categories: [
      {
        name: "Fitness & Sports",
        subcategories: [
          "Gyms & Fitness Centers",
          "Yoga & Pilates Studios",
          "Sports Equipment",
          "Personal Training",
        ],
      },
      {
        name: "Medical & Pharmacy",
        subcategories: [
          "Pharmacies",
          "Dental Clinics",
          "Opticians & Eyewear",
          "Chiropractic & Physical Therapy",
        ],
      },
      {
        name: "Spa & Relaxation",
        subcategories: ["Massage Therapy", "Day Spas", "Wellness Retreats"],
      },
    ],
  },
  {
    sector: "Entertainment & Leisure",
    categories: [
      {
        name: "Amusements & Activities",
        subcategories: [
          "Movie Theaters",
          "Bowling Alleys",
          "Arcades & Gaming Zones",
          "Theme Parks",
        ],
      },
      {
        name: "Arts & Culture",
        subcategories: [
          "Museum & Galleries",
          "Theaters & Concert Halls",
          "Music & Art Classes",
        ],
      },
    ],
  },
  {
    sector: "Services",
    categories: [
      {
        name: "Automotive Services",
        subcategories: [
          "Car Wash & Detailing",
          "Auto Repair & Maintenance",
          "Tire Shops",
        ],
      },
      {
        name: "Personal Services",
        subcategories: [
          "Hair Salons & Barbers",
          "Nail Salons",
          "Dry Cleaning & Laundry",
          "Pet Grooming",
        ],
      },
    ],
  },
];

async function seedProd() {
  console.log("Initializing connection to prod database...");
  await dataSource.initialize();
  console.log("Connected!");

  try {
    const sectorRepo = dataSource.getRepository(Sector);
    const categoryRepo = dataSource.getRepository(Category);
    const subCategoryRepo = dataSource.getRepository(SubCategory);
    const participantRepo = dataSource.getRepository(Participant);

    console.log("Seeding sectors, categories, and subcategories...");

    for (const item of taxonomyData) {
      let sector = await sectorRepo.findOne({ where: { name: item.sector } });
      if (!sector) {
        sector = await sectorRepo.save({ name: item.sector });
        console.log(`Created Sector: ${item.sector}`);
      } else {
        console.log(`Sector already exists: ${item.sector}`);
      }

      for (const catItem of item.categories) {
        let category = await categoryRepo.findOne({
          where: { name: catItem.name },
          relations: ["sector"],
        });
        if (!category) {
          category = await categoryRepo.save({
            name: catItem.name,
            sector: sector,
          });
          console.log(`Created Category: ${catItem.name}`);
        } else {
          console.log(`Category already exists: ${catItem.name}`);
        }

        for (const subName of catItem.subcategories) {
          const subCategory = await subCategoryRepo.findOne({
            where: { name: subName },
            relations: ["category"],
          });
          if (!subCategory) {
            await subCategoryRepo.save({
              name: subName,
              category: category,
            });
            console.log(`Created Subcategory: ${subName}`);
          } else {
            console.log(`Subcategory already exists: ${subName}`);
          }
        }
      }
    }

    console.log("Seeding participant user...");
    const hashedPassword = await bcrypt.hash("password", 10);
    const userEmail = "user@example.com";
    const user = await participantRepo.findOne({ where: { email: userEmail } });
    if (!user) {
      await participantRepo.save({
        name: "Test User",
        email: userEmail,
        password: hashedPassword,
        role: Role.Participant,
        uniqueCode: nanoid(9),
      } as Participant);
      console.log(`Created user: ${userEmail} / password: password`);
    } else {
      console.log(`User already exists: ${userEmail}`);
    }

    console.log("Plans are managed from Admin > Plans & Tiers and seeded automatically by PlansService when empty.");

    console.log("Prod seeding completed successfully!");
  } catch (error) {
    console.error("Error during seeding:", error);
    throw error;
  } finally {
    await dataSource.destroy();
  }
}

seedProd().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
