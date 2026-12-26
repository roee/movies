-- Movies: everything lives in the `movies` schema, so the project can be shared with other apps.
-- `npm run db` runs this file, then loads the data. Safe to run again.

create schema if not exists movies;
comment on schema movies is 'Movies (movies.adlerlab.com, repo roee/movies). Only that app reads or changes these tables.';
grant usage on schema movies to service_role;
alter default privileges in schema movies grant all on tables to service_role;

create table if not exists movies.titles (
  id text primary key,                       -- IMDb id, e.g. tt0090605
  type text not null,                        -- movie, tvSeries, tvMiniSeries, ...
  title text not null,
  original_title text,
  year int,
  end_year int,
  runtime_min int,
  genres text[] not null default '{}',
  imdb_rating numeric(3,1),
  imdb_votes int
);

create table if not exists movies.ratings (
  title_id text primary key references movies.titles on delete cascade,
  rating smallint not null check (rating between 1 and 10),   -- the latest score; older ones are in rating_changes
  rated_on date not null,                                     -- the original date, estimated where flagged
  rated_on_estimated boolean not null default false,
  last_rated_on date not null                                 -- the date IMDb shows
);

create table if not exists movies.people (
  id text primary key,                       -- IMDb id, e.g. nm0000116
  name text not null,
  born int,
  died int,
  professions text[] not null default '{}'
);

create table if not exists movies.credits (
  title_id text not null references movies.titles on delete cascade,
  person_id text not null references movies.people on delete cascade,
  role text not null check (role in ('director', 'writer', 'producer', 'actor', 'actress', 'self')),
  position int,                              -- billing order
  characters text[],
  primary key (title_id, person_id, role)
);
create index if not exists credits_person on movies.credits (person_id, role);

-- What a rating was before it changed, noted by `npm run update` from the day it came into use.
create table if not exists movies.rating_changes (
  title_id text not null references movies.titles on delete cascade,
  changed_on date not null,
  old_rating smallint not null,
  new_rating smallint not null,
  old_rated_on date not null,
  primary key (title_id, changed_on)
);

-- No policies: browsers never read these tables. The site uses a file built from the same data.
alter table movies.titles enable row level security;
alter table movies.ratings enable row level security;
alter table movies.people enable row level security;
alter table movies.credits enable row level security;
alter table movies.rating_changes enable row level security;
