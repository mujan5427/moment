-- Enforce that display names are unique per Moment. See AWA-41: two people
-- with the same display_name in the same Moment must not silently overwrite
-- one another's availability; the API now returns 409 instead.
CREATE UNIQUE INDEX "Participant_momentId_displayName_key" ON "Participant"("momentId", "displayName");
