-- 称号のお知らせ（ポップ）で、その人に最後に見せた時点の称号の一覧（JSON）。NULL ならまだ一度も見せていない
-- 今の称号とくらべて、増えた分を「手に入れた」、減った分を「外れた」として見せる
ALTER TABLE users ADD COLUMN title_seen TEXT;
