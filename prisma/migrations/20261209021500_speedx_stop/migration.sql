-- "Vinted drop-off" is the SpeedX drop-off; name the stop after the label.
UPDATE "Sale" SET "dropOff" = CASE WHEN "carrier" = 'USPS' THEN 'Post Office' ELSE 'SpeedX' END WHERE "dropOff" = 'Vinted drop-off';
UPDATE "Errand" e SET "place" = s."dropOff" FROM "Sale" s WHERE e."saleId" = s."id" AND e."place" = 'Vinted drop-off';
UPDATE "Errand" SET "place" = 'SpeedX' WHERE "place" = 'Vinted drop-off';
