-- Orientierung: Option „Asexuell“ entfernt.
-- Sedcards, die sie gewählt hatten, verlieren nur diese Auswahl (Angabe danach leer).
DELETE FROM "FilterOption"
WHERE "value" = 'asexuell'
  AND "filterId" IN (SELECT "id" FROM "FilterDefinition" WHERE "key" = 'orientierung');
