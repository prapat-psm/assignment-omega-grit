CREATE TABLE "booking_seats" (
	"booking_id" uuid NOT NULL,
	"seat_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	CONSTRAINT "booking_seats_seat_id_unique" UNIQUE("seat_id")
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"event_id" uuid NOT NULL,
	"hold_id" uuid NOT NULL,
	"customer_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"total_satang" integer NOT NULL,
	"payment_method" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_code_unique" UNIQUE("code"),
	CONSTRAINT "bookings_hold_id_unique" UNIQUE("hold_id"),
	CONSTRAINT "bookings_id_event_id_unique" UNIQUE("id","event_id"),
	CONSTRAINT "bookings_payment_method_check" CHECK ("bookings"."payment_method" in ('promptpay', 'card', 'mobile_banking')),
	CONSTRAINT "bookings_total_satang_non_negative" CHECK ("bookings"."total_satang" >= 0)
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"artist" text NOT NULL,
	"venue" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"poster_url" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "events_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "seat_holds" (
	"seat_id" uuid PRIMARY KEY NOT NULL,
	"hold_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"zone_id" uuid NOT NULL,
	"row_label" text NOT NULL,
	"number" integer NOT NULL,
	CONSTRAINT "seats_zone_row_number_unique" UNIQUE("zone_id","row_label","number"),
	CONSTRAINT "seats_id_event_id_unique" UNIQUE("id","event_id")
);
--> statement-breakpoint
CREATE TABLE "zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"price_satang" integer NOT NULL,
	"color" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "zones_id_event_id_unique" UNIQUE("id","event_id"),
	CONSTRAINT "zones_price_satang_non_negative" CHECK ("zones"."price_satang" >= 0)
);
--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_booking_event_fk" FOREIGN KEY ("booking_id","event_id") REFERENCES "public"."bookings"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_seat_event_fk" FOREIGN KEY ("seat_id","event_id") REFERENCES "public"."seats"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seat_holds" ADD CONSTRAINT "seat_holds_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seat_holds" ADD CONSTRAINT "seat_holds_seat_event_fk" FOREIGN KEY ("seat_id","event_id") REFERENCES "public"."seats"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seats" ADD CONSTRAINT "seats_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seats" ADD CONSTRAINT "seats_zone_event_fk" FOREIGN KEY ("zone_id","event_id") REFERENCES "public"."zones"("id","event_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zones" ADD CONSTRAINT "zones_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_seats_booking_id_idx" ON "booking_seats" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "seat_holds_hold_id_idx" ON "seat_holds" USING btree ("hold_id");--> statement-breakpoint
CREATE INDEX "seat_holds_expires_at_idx" ON "seat_holds" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "seats_event_id_idx" ON "seats" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "zones_event_id_idx" ON "zones" USING btree ("event_id");