##==============
## DB Creation
##==============
drop schema if exists garden_management_system;
create schema garden_management_system;

use garden_management_system;

##==============
## Creating Tables
##==============

CREATE TABLE PLANT
(
  plant_ID INT,
  latin_name VARCHAR(100),
  colloquial_name VARCHAR(100),
  elevation INT,
  precipitation INT,
  sunlight VARCHAR(30),
  num_harvests INT,
  PRIMARY KEY (plant_ID),
  CHECK (num_harvests >= 0),
  CHECK (precipitation >= 0)
);

CREATE TABLE HARVEST
(
	plant_product_id INT,
    plant_product_name VARCHAR(100),
    harvested_amount INT,
    PRIMARY KEY (plant_product_id),
    CHECK (harvested_amount >= 0)
);

ALTER TABLE PLANT ADD COLUMN product_id INT;
ALTER TABLE PLANT ADD FOREIGN KEY (product_id) REFERENCES HARVEST(plant_product_id);

CREATE TABLE MARKET_STALLS
(
  vendor_name VARCHAR(100),
  stall_id INT,
  stall_number INT,
  street_num INT,
  street_name VARCHAR(100),
  city VARCHAR(100),
  state VARCHAR(50),
  country VARCHAR(50),
  zip VARCHAR(10),
  PRIMARY KEY (stall_id)
);

CREATE TABLE STALL_INVENTORY
(
	product_id INT,
    product_name VARCHAR(100),
    amount INT,
    stall_id INT,
    PRIMARY KEY (product_id),
    CHECK (amount >= 0),
    FOREIGN KEY (product_id) REFERENCES HARVEST(plant_product_id),
    FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE WATER_ALLOTMENT
(
  watering_frequency INT,
  p_ID INT,
  PRIMARY KEY (watering_frequency),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE GARDENER
(
  employee_id INT,
  first_name VARCHAR(50),
  middle_name VARCHAR(50),
  last_name VARCHAR(50),
  salary DECIMAL(10,2) CHECK (salary >= 0),
  house_number INT,
  street_name VARCHAR(100),
  apartment_num VARCHAR(10),
  city VARCHAR(100),
  state VARCHAR(100),
  country VARCHAR(50),
  zip_code VARCHAR(10),
  date_of_birth DATE,
  schedule VARCHAR(100),
  stall_id INT,
  watering_frequency INT,
  PRIMARY KEY (employee_id),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id),
  FOREIGN KEY (watering_frequency) REFERENCES WATER_ALLOTMENT(watering_frequency)
);

CREATE TABLE GARDEN_PLOT
(
  minimum_gardeners_needed INT CHECK (minimum_gardeners_needed >= 0),
  garden_plot_id INT,
  p_ID INT,
  PRIMARY KEY (garden_plot_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE CARETAKER
(
  p_ID INT,
  employee_id INT,
  PRIMARY KEY (p_ID, employee_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE LISTING
(
  p_ID INT,
  stall_id INT,
  PRIMARY KEY (p_ID, stall_id),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE WORK_SCHEDULED
(
  garden_plot_id INT,
  employee_id INT,
  PRIMARY KEY (garden_plot_id, employee_id),
  FOREIGN KEY (garden_plot_id) REFERENCES GARDEN_PLOT(garden_plot_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE PLANT_CATEGORY
(
  category VARCHAR(50),
  p_ID INT,
  PRIMARY KEY (category, p_ID),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE PLANT_SEASONS_GROWING
(
  seasons_growing VARCHAR(20),
  p_ID INT,
  PRIMARY KEY (seasons_growing, p_ID),
  FOREIGN KEY (p_ID) REFERENCES PLANT(plant_ID)
);

CREATE TABLE GARDENER_ADDRESS
(
  address VARCHAR(200),
  employee_id INT,
  PRIMARY KEY (address, employee_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE GARDENER_PHONE_NUMBER
(
  phone_number VARCHAR(20),
  employee_id INT,
  PRIMARY KEY (phone_number, employee_id),
  FOREIGN KEY (employee_id) REFERENCES GARDENER(employee_id)
);

CREATE TABLE MARKET_STALLS_PAYMENT_METHOD
(
  payment_method VARCHAR(30),
  stall_id INT,
  PRIMARY KEY (payment_method, stall_id),
  FOREIGN KEY (stall_id) REFERENCES MARKET_STALLS(stall_id)
);

CREATE TABLE GARDEN_PLOT_ACTIVE_SEASON
(
  active_season VARCHAR(20),
  garden_plot_id INT,
  PRIMARY KEY (active_season, garden_plot_id),
  FOREIGN KEY (garden_plot_id) REFERENCES GARDEN_PLOT(garden_plot_id)
);

CREATE TABLE WATER_ALLOTMENT_WATER_AMOUNT
(
  water_amount DECIMAL(8,2) CHECK (water_amount > 0),
  watering_frequency INT,
  PRIMARY KEY (water_amount, watering_frequency),
  FOREIGN KEY (watering_frequency) REFERENCES WATER_ALLOTMENT(watering_frequency)
);

##==============
## Adding data
##==============

-- Insert parent tables before the tables that reference them.

INSERT INTO HARVEST (plant_product_id, plant_product_name, harvested_amount) VALUES
  (1, 'Roma Tomatoes', 120),
  (2, 'Basil Leaves', 60),
  (3, 'Sweet Corn', 200);
SELECT * FROM HARVEST;

INSERT INTO PLANT (plant_ID, latin_name, colloquial_name, elevation, precipitation, sunlight, num_harvests, product_id) VALUES
  (1, 'Solanum lycopersicum', 'Tomato', 300, 800, 'Full sun', 3, 1),
  (2, 'Ocimum basilicum', 'Basil', 200, 600, 'Partial sun', 5, 2),
  (3, 'Zea mays', 'Corn', 250, 700, 'Full sun', 1, 3);
SELECT * FROM PLANT;

INSERT INTO MARKET_STALLS (vendor_name, stall_id, stall_number, street_num, street_name, city, state, country, zip) VALUES
  ('Green Thumb Produce', 1, 12, 45, 'Main Street', 'Kingston', 'RI', 'USA', '02881'),
  ('Harvest Hollow', 2, 7, 100, 'Market Square', 'Providence', 'RI', 'USA', '02903');
SELECT * FROM MARKET_STALLS;

INSERT INTO STALL_INVENTORY (product_id, product_name, amount, stall_id) VALUES
  (1, 'Roma Tomatoes', 80, 1),
  (2, 'Basil Leaves', 40, 1),
  (3, 'Sweet Corn', 150, 2);
SELECT * FROM STALL_INVENTORY;

INSERT INTO WATER_ALLOTMENT (watering_frequency, p_ID) VALUES
  (2, 1),
  (3, 2),
  (1, 3);
SELECT * FROM WATER_ALLOTMENT;

INSERT INTO GARDENER (employee_id, first_name, middle_name, last_name, salary, house_number, street_name, apartment_num, city, state, country, zip_code, date_of_birth, schedule, stall_id, watering_frequency) VALUES
  (1, 'Maria', 'Elena', 'Lopez', 42000.00, 12, 'Elm Street', NULL, 'Kingston', 'RI', 'USA', '02881', '1990-04-12', 'Mon-Fri 8am-4pm', 1, 2),
  (2, 'James', 'Alan', 'Carter', 38500.50, 88, 'Oak Avenue', '2B', 'Providence', 'RI', 'USA', '02903', '1985-09-30', 'Tue-Sat 7am-3pm', 2, 3);
SELECT * FROM GARDENER;

INSERT INTO GARDEN_PLOT (minimum_gardeners_needed, garden_plot_id, p_ID) VALUES
  (2, 1, 1),
  (1, 2, 2),
  (3, 3, 3);
SELECT * FROM GARDEN_PLOT;

INSERT INTO CARETAKER (p_ID, employee_id) VALUES
  (1, 1),
  (2, 1),
  (3, 2);
SELECT * FROM CARETAKER;

INSERT INTO LISTING (p_ID, stall_id) VALUES
  (1, 1),
  (2, 1),
  (3, 2);
SELECT * FROM LISTING;

INSERT INTO WORK_SCHEDULED (garden_plot_id, employee_id) VALUES
  (1, 1),
  (2, 1),
  (3, 2);
SELECT * FROM WORK_SCHEDULED;

INSERT INTO PLANT_CATEGORY (category, p_ID) VALUES
  ('Vegetable', 1),
  ('Herb', 2),
  ('Grain', 3);
SELECT * FROM PLANT_CATEGORY;

INSERT INTO PLANT_SEASONS_GROWING (seasons_growing, p_ID) VALUES
  ('Summer', 1),
  ('Spring', 2),
  ('Summer', 2),
  ('Summer', 3);
SELECT * FROM PLANT_SEASONS_GROWING;

INSERT INTO GARDENER_ADDRESS (address, employee_id) VALUES
  ('12 Elm Street, Kingston, RI 02881', 1),
  ('88 Oak Avenue Apt 2B, Providence, RI 02903', 2);
SELECT * FROM GARDENER_ADDRESS;

INSERT INTO GARDENER_PHONE_NUMBER (phone_number, employee_id) VALUES
  ('401-555-0101', 1),
  ('401-555-0102', 2);
SELECT * FROM GARDENER_PHONE_NUMBER;

INSERT INTO MARKET_STALLS_PAYMENT_METHOD (payment_method, stall_id) VALUES
  ('Cash', 1),
  ('Credit Card', 1),
  ('Cash', 2);
SELECT * FROM MARKET_STALLS_PAYMENT_METHOD;

INSERT INTO GARDEN_PLOT_ACTIVE_SEASON (active_season, garden_plot_id) VALUES
  ('Summer', 1),
  ('Spring', 2),
  ('Summer', 3);
SELECT * FROM GARDEN_PLOT_ACTIVE_SEASON;

INSERT INTO WATER_ALLOTMENT_WATER_AMOUNT (water_amount, watering_frequency) VALUES
  (1.50, 1),
  (2.00, 2),
  (2.50, 3);
SELECT * FROM WATER_ALLOTMENT_WATER_AMOUNT;


##==============
## Search Queries
##==============

-- 1. Find plants by common or scientific name.
SELECT plant_ID, latin_name, colloquial_name
FROM PLANT
WHERE LOWER(latin_name) LIKE '%tomato%'
   OR LOWER(colloquial_name) LIKE '%tomato%'
ORDER BY colloquial_name;

-- 2. Find plants suitable for given growing conditions.
-- sunlight is stored as text, not a number. Compared without LOWER() so MySQL can
-- use idx_plant_sunlight_precip (the column's collation already ignores case).
SELECT plant_ID, colloquial_name, elevation, precipitation, sunlight
FROM PLANT
WHERE sunlight = 'Full sun'
  AND precipitation >= 700
ORDER BY precipitation DESC;

-- 3. Find plants in a given category.
SELECT p.plant_ID, p.latin_name, p.colloquial_name, pc.category
FROM PLANT AS p
JOIN PLANT_CATEGORY AS pc ON p.plant_ID = pc.p_ID
WHERE LOWER(pc.category) = 'vegetable'
ORDER BY p.colloquial_name;

-- 4. Find plants that grow in a particular season.
SELECT p.plant_ID, p.colloquial_name, psg.seasons_growing
FROM PLANT AS p
JOIN PLANT_SEASONS_GROWING AS psg ON p.plant_ID = psg.p_ID
WHERE LOWER(psg.seasons_growing) = 'summer'
ORDER BY p.colloquial_name;

-- 5. Find garden plots active in a given season.
SELECT gp.garden_plot_id, p.colloquial_name,
       gpas.active_season, gp.minimum_gardeners_needed
FROM GARDEN_PLOT AS gp
JOIN PLANT AS p ON gp.p_ID = p.plant_ID
JOIN GARDEN_PLOT_ACTIVE_SEASON AS gpas
  ON gp.garden_plot_id = gpas.garden_plot_id
WHERE LOWER(gpas.active_season) = 'summer'
ORDER BY gp.garden_plot_id;

-- 6. List gardeners assigned to a specific plot.
SELECT gp.garden_plot_id, g.employee_id,
       g.first_name, g.last_name, g.schedule
FROM GARDEN_PLOT AS gp
JOIN WORK_SCHEDULED AS ws
  ON gp.garden_plot_id = ws.garden_plot_id
JOIN GARDENER AS g ON ws.employee_id = g.employee_id
WHERE gp.garden_plot_id = 1
ORDER BY g.last_name, g.first_name;

-- 7. Find plots with fewer gardeners than required.
SELECT gp.garden_plot_id, p.colloquial_name,
       gp.minimum_gardeners_needed,
       COUNT(ws.employee_id) AS assignedGardeners,
       gp.minimum_gardeners_needed -
       COUNT(ws.employee_id) AS gardenersNeeded
FROM GARDEN_PLOT AS gp
JOIN PLANT AS p ON gp.p_ID = p.plant_ID
LEFT JOIN WORK_SCHEDULED AS ws
  ON gp.garden_plot_id = ws.garden_plot_id
GROUP BY gp.garden_plot_id, p.colloquial_name,
         gp.minimum_gardeners_needed
HAVING COUNT(ws.employee_id) < gp.minimum_gardeners_needed
ORDER BY gardenersNeeded DESC, gp.garden_plot_id;

-- 8. Search gardeners by first or last name.
SELECT employee_id, first_name, last_name, schedule
FROM GARDENER
WHERE LOWER(first_name) LIKE '%maria%'
   OR LOWER(last_name) LIKE '%maria%'
ORDER BY last_name, first_name;

-- 9. Find gardeners responsible for a particular plant.
SELECT p.plant_ID, p.colloquial_name,
       g.employee_id, g.first_name, g.last_name
FROM PLANT AS p
JOIN CARETAKER AS c ON p.plant_ID = c.p_ID
JOIN GARDENER AS g ON c.employee_id = g.employee_id
WHERE LOWER(p.colloquial_name) LIKE '%tomato%'
ORDER BY g.last_name, g.first_name;

-- 10. Find watering requirements for a plant.
SELECT p.plant_ID, p.colloquial_name,
       wa.watering_frequency, wawa.water_amount
FROM PLANT AS p
JOIN WATER_ALLOTMENT AS wa ON p.plant_ID = wa.p_ID
LEFT JOIN WATER_ALLOTMENT_WATER_AMOUNT AS wawa
  ON wa.watering_frequency = wawa.watering_frequency
WHERE LOWER(p.colloquial_name) LIKE '%tomato%'
ORDER BY wa.watering_frequency;

-- 11. Find stalls where a named plant is listed for sale.
SELECT ms.stall_id, ms.stall_number, ms.vendor_name,
       ms.city, ms.state, p.plant_ID, p.colloquial_name
FROM MARKET_STALLS AS ms
JOIN LISTING AS l ON ms.stall_id = l.stall_id
JOIN PLANT AS p ON l.p_ID = p.plant_ID
WHERE LOWER(p.colloquial_name) LIKE '%tomato%'
ORDER BY ms.vendor_name;

-- 12. Find stalls with a named product in inventory.
SELECT ms.stall_id, ms.stall_number, ms.vendor_name,
       si.product_id, si.product_name, si.amount,
       ms.city, ms.state
FROM MARKET_STALLS AS ms
JOIN STALL_INVENTORY AS si ON ms.stall_id = si.stall_id
WHERE LOWER(si.product_name) LIKE '%tomato%'
ORDER BY ms.vendor_name, si.product_name;

-- 13. Find gardeners and assigned watering frequencies.
-- Replacement for the horticulture training query.
SELECT g.employee_id, g.first_name, g.last_name,
       g.schedule, wa.watering_frequency,
       p.colloquial_name
FROM GARDENER AS g
JOIN WATER_ALLOTMENT AS wa
  ON g.watering_frequency = wa.watering_frequency
JOIN PLANT AS p ON wa.p_ID = p.plant_ID
ORDER BY g.last_name, g.first_name;

-- 14. Find harvest products associated with a plant.
-- Replacement for the horticulture class query.
SELECT p.plant_ID, p.colloquial_name,
       h.plant_product_id, h.plant_product_name,
       h.harvested_amount
FROM PLANT AS p
JOIN HARVEST AS h ON p.product_id = h.plant_product_id
WHERE LOWER(p.colloquial_name) LIKE '%tomato%'
ORDER BY h.plant_product_name;

-- 15. Find stalls accepting a given payment method.
SELECT ms.stall_id, ms.stall_number, ms.vendor_name,
       ms.city, ms.state, mspm.payment_method
FROM MARKET_STALLS AS ms
JOIN MARKET_STALLS_PAYMENT_METHOD AS mspm
  ON ms.stall_id = mspm.stall_id
WHERE LOWER(mspm.payment_method) = 'cash'
ORDER BY ms.vendor_name;

-- 16. Find gardeners assigned to a specific market stall.
SELECT ms.stall_id, ms.stall_number, ms.vendor_name,
       g.employee_id, g.first_name,
       g.last_name, g.schedule
FROM MARKET_STALLS AS ms
JOIN GARDENER AS g ON ms.stall_id = g.stall_id
WHERE ms.stall_id = 1
ORDER BY g.last_name, g.first_name;


##==============
## Indexes
##==============
-- Primary keys and foreign keys are already indexed by InnoDB. Composite PKs such as
-- PLANT_CATEGORY(category, p_ID) and PLANT_SEASONS_GROWING(seasons_growing, p_ID) already
-- cover lookups by category/season, so no extra index is needed there.
-- The indexes below target the columns used in the search queries above.

-- Plant lookup by common / scientific name (queries 1, 9, 10, 11, 14)
CREATE INDEX idx_plant_colloquial_name ON PLANT (colloquial_name);
CREATE INDEX idx_plant_latin_name ON PLANT (latin_name);

-- Growing-condition search (query 2): equality on sunlight, range on precipitation
CREATE INDEX idx_plant_sunlight_precip ON PLANT (sunlight, precipitation);

-- Gardener search and ordering by name (queries 6, 8, 9, 13, 16)
CREATE INDEX idx_gardener_name ON GARDENER (last_name, first_name);

-- Vendor and location lookups for market stalls
CREATE INDEX idx_stall_vendor_name ON MARKET_STALLS (vendor_name);
CREATE INDEX idx_stall_city_state ON MARKET_STALLS (city, state);

-- Inventory search by product name (query 12)
CREATE INDEX idx_stall_inventory_product_name ON STALL_INVENTORY (product_name);

SHOW INDEX FROM PLANT;
SHOW INDEX FROM GARDENER;

-- Verify an index is used:
EXPLAIN SELECT plant_ID, colloquial_name FROM PLANT WHERE colloquial_name = 'Tomato';
EXPLAIN SELECT plant_ID, colloquial_name FROM PLANT WHERE sunlight = 'Full sun' AND precipitation >= 700;


##==============
## Views
##==============

-- View 1: Plant catalog with product, categories and growing seasons in one row
CREATE OR REPLACE VIEW v_plant_overview AS
SELECT p.plant_ID, p.colloquial_name, p.latin_name, p.sunlight,
       p.elevation, p.precipitation, p.num_harvests,
       h.plant_product_name,
       (SELECT GROUP_CONCAT(pc.category ORDER BY pc.category SEPARATOR ', ')
          FROM PLANT_CATEGORY pc WHERE pc.p_ID = p.plant_ID) AS categories,
       (SELECT GROUP_CONCAT(psg.seasons_growing ORDER BY psg.seasons_growing SEPARATOR ', ')
          FROM PLANT_SEASONS_GROWING psg WHERE psg.p_ID = p.plant_ID) AS growing_seasons
FROM PLANT p
LEFT JOIN HARVEST h ON p.product_id = h.plant_product_id;

-- View 2: Plots that are understaffed (reuses logic of query 7)
CREATE OR REPLACE VIEW v_understaffed_plots AS
SELECT gp.garden_plot_id, p.colloquial_name,
       gp.minimum_gardeners_needed,
       COUNT(ws.employee_id) AS assigned_gardeners,
       gp.minimum_gardeners_needed - COUNT(ws.employee_id) AS gardeners_needed
FROM GARDEN_PLOT gp
JOIN PLANT p ON gp.p_ID = p.plant_ID
LEFT JOIN WORK_SCHEDULED ws ON gp.garden_plot_id = ws.garden_plot_id
GROUP BY gp.garden_plot_id, p.colloquial_name, gp.minimum_gardeners_needed
HAVING COUNT(ws.employee_id) < gp.minimum_gardeners_needed;

-- View 3: Gardener roster with contact info, stall, and plant count (hides salary / birth date)
CREATE OR REPLACE VIEW v_gardener_roster AS
SELECT g.employee_id,
       CONCAT(g.first_name, ' ', g.last_name) AS full_name,
       g.schedule,
       (SELECT GROUP_CONCAT(gpn.phone_number ORDER BY gpn.phone_number SEPARATOR ', ')
          FROM GARDENER_PHONE_NUMBER gpn WHERE gpn.employee_id = g.employee_id) AS phone_number,
       ms.vendor_name AS assigned_stall,
       (SELECT COUNT(*) FROM CARETAKER c WHERE c.employee_id = g.employee_id) AS plants_cared_for
FROM GARDENER g
LEFT JOIN MARKET_STALLS ms ON g.stall_id = ms.stall_id;

-- View 4: Stall inventory with location and accepted payment methods
CREATE OR REPLACE VIEW v_stall_inventory_detail AS
SELECT ms.stall_id, ms.vendor_name, ms.stall_number, ms.city, ms.state,
       si.product_name, si.amount,
       (SELECT GROUP_CONCAT(m.payment_method ORDER BY m.payment_method SEPARATOR ', ')
          FROM MARKET_STALLS_PAYMENT_METHOD m WHERE m.stall_id = ms.stall_id) AS payment_methods
FROM MARKET_STALLS ms
JOIN STALL_INVENTORY si ON ms.stall_id = si.stall_id;

-- View 5: Watering schedule per plant
CREATE OR REPLACE VIEW v_watering_schedule AS
SELECT p.plant_ID, p.colloquial_name,
       wa.watering_frequency, wawa.water_amount
FROM PLANT p
JOIN WATER_ALLOTMENT wa ON p.plant_ID = wa.p_ID
LEFT JOIN WATER_ALLOTMENT_WATER_AMOUNT wawa
  ON wa.watering_frequency = wawa.watering_frequency;

-- View 6: Harvest produced vs. amount still unaccounted for after stocking stalls
CREATE OR REPLACE VIEW v_harvest_vs_stock AS
SELECT h.plant_product_id, h.plant_product_name, h.harvested_amount,
       COALESCE(SUM(si.amount), 0) AS stocked_at_stalls,
       h.harvested_amount - COALESCE(SUM(si.amount), 0) AS remaining
FROM HARVEST h
LEFT JOIN STALL_INVENTORY si ON h.plant_product_id = si.product_id
GROUP BY h.plant_product_id, h.plant_product_name, h.harvested_amount;

-- Sample queries against the views
SELECT * FROM v_plant_overview;
SELECT * FROM v_understaffed_plots;
SELECT * FROM v_gardener_roster;
SELECT * FROM v_stall_inventory_detail WHERE payment_methods LIKE '%Credit Card%';
SELECT * FROM v_watering_schedule ORDER BY watering_frequency;
SELECT * FROM v_harvest_vs_stock;


##==============
## Access control (DCL)
##==============
-- Roles: who may do what. Run as an administrator (root). Not run by the website's Reset.
-- garden_viewer: read-only (website visitors, instructor in Workbench).
-- garden_editor: read + add/change/delete rows (the Garden Manager app). No DROP/ALTER.
CREATE ROLE IF NOT EXISTS 'garden_viewer', 'garden_editor';
GRANT SELECT, SHOW VIEW ON garden_management_system.* TO 'garden_viewer';
GRANT SELECT, SHOW VIEW, INSERT, UPDATE, DELETE ON garden_management_system.* TO 'garden_editor';

-- Example: a read-only user (replace the password before running).
CREATE USER IF NOT EXISTS 'garden_demo'@'%' IDENTIFIED BY 'ChangeMe-2026!';
GRANT 'garden_viewer' TO 'garden_demo'@'%';
SET DEFAULT ROLE 'garden_viewer' TO 'garden_demo'@'%';
SHOW GRANTS FOR 'garden_demo'@'%' USING 'garden_viewer';

-- REVOKE example: take a permission away again.
REVOKE DELETE ON garden_management_system.* FROM 'garden_editor';
GRANT DELETE ON garden_management_system.* TO 'garden_editor';
SHOW GRANTS FOR 'garden_editor';
