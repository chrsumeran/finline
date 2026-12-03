-- Conditioning and growing out record the day they began, like spawning, hatching and
-- free-swimming. Spawns that reached them before this have no day for them, and the app falls
-- back to the day the pair was added and the last day recorded.
alter table spawns
  add column conditioning_on date,
  add column growing_out_on  date;
