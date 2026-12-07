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

create table if not exists connections (
  user_id varchar(64) not null default 'me',
  provider varchar(32) not null,
  account_id varchar(128) not null,
  account_label varchar(255) not null,
  access_token text not null,
  refresh_token text null,
  expires_at datetime(3) null,
  scope text null,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  primary key (user_id, provider)
) default charset = utf8mb4;

create table if not exists users (
  id varchar(64) not null primary key,
  handle varchar(32) not null,
  name varchar(64) not null,
  key_hash char(64) null,
  is_public tinyint(1) not null default 1,
  created_at timestamp not null default current_timestamp,
  unique key users_handle (handle)
) default charset = utf8mb4;

create table if not exists invites (
  code varchar(32) not null primary key,
  note varchar(255) null,
  used_by varchar(64) null,
  used_at timestamp null,
  created_at timestamp not null default current_timestamp
) default charset = utf8mb4;
