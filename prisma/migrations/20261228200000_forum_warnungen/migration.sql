-- AlterTable
ALTER TABLE "ForumCategory" ADD COLUMN     "warnings" BOOLEAN NOT NULL DEFAULT false;

-- Bereich „Warnungen“ direkt nach „Sicherheit“ einfügen
UPDATE "ForumCategory" SET "sortOrder" = "sortOrder" + 1
  WHERE "sortOrder" > COALESCE((SELECT "sortOrder" FROM "ForumCategory" WHERE "slug" = 'sicherheit'), 999);
INSERT INTO "ForumCategory" ("id", "slug", "name", "description", "sortOrder", "active", "warnings")
  SELECT 'forumcat_warnungen', 'warnungen', 'Warnungen',
         'Erfahrungen mit Kunden, z. B. unangenehmes Verhalten oder nicht gezahlt. Nur für Inserentinnen mit veröffentlichter Sedcard. Telefonnummern werden automatisch verdeckt; Beiträge werden nach 12 Monaten gelöscht.',
         COALESCE((SELECT "sortOrder" + 1 FROM "ForumCategory" WHERE "slug" = 'sicherheit'), 99), true, true
  WHERE NOT EXISTS (SELECT 1 FROM "ForumCategory" WHERE "slug" = 'warnungen');
UPDATE "ForumCategory" SET "description" = 'Tipps zur eigenen Sicherheit. Warnungen vor bestimmten Kunden bitte im Bereich „Warnungen“.'
  WHERE "slug" = 'sicherheit';
