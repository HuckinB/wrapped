create table if not exists events (
  id bigint unsigned not null auto_increment primary key,
  user_id varchar(64) not null default 'me',
  platform varchar(32) not null,
  type varchar(32) not null,
  `key` text not null,
  key_hash char(40) as (sha1(`key`)) stored,
  ts datetime(3) not null,
  payload json not null,
  unique key events_uniq (user_id, platform, type, key_hash),
  key events_lookup (user_id, platform, ts)
) default charset = utf8mb4;

create table if not exists wrapped (
  user_id varchar(64) not null default 'me',
  `year` smallint not null,
  platform varchar(32) not null,
  data json not null,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  primary key (user_id, `year`, platform)
) default charset = utf8mb4;
