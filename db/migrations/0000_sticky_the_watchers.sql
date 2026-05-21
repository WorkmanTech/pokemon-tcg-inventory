CREATE TYPE "public"."card_condition" AS ENUM('NM', 'LP', 'MP', 'HP', 'DMG');--> statement-breakpoint
CREATE TABLE "cards" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"set_id" text NOT NULL,
	"set_name" text NOT NULL,
	"number" text NOT NULL,
	"rarity" text,
	"image_small" text NOT NULL,
	"image_large" text NOT NULL,
	"tcgplayer" jsonb,
	"cardmarket" jsonb,
	"prices_updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inventory_id" uuid NOT NULL,
	"card_id" text NOT NULL,
	"condition" "card_condition" NOT NULL,
	"is_foil" boolean DEFAULT false NOT NULL,
	"is_reverse_holo" boolean DEFAULT false NOT NULL,
	"photo_url" text NOT NULL,
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	"listed_price_cents" integer,
	"sold_at" timestamp with time zone,
	"sold_price_cents" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_cards" ADD CONSTRAINT "inventory_cards_inventory_id_inventories_id_fk" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_cards" ADD CONSTRAINT "inventory_cards_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_cards_card_id_idx" ON "inventory_cards" USING btree ("card_id");--> statement-breakpoint
CREATE INDEX "inventory_cards_available_idx" ON "inventory_cards" USING btree ("inventory_id","sold_at");