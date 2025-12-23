-- public.content_ideas definition

-- Drop table

-- DROP TABLE public.content_ideas;

CREATE TABLE public.content_ideas (
  ideaid int4 DEFAULT nextval('contentideas_ideaid_seq'::regclass) NOT NULL,
  title text NOT NULL,
  hook text NULL,
  description text NULL,
  shortformvideoideas text NULL,
  generateideaintolongform bool DEFAULT false NULL,
  generateddate timestamptz DEFAULT CURRENT_TIMESTAMP NULL,
  topic text NULL,
  week text NULL,
  googledocs text NULL,
  CONSTRAINT contentideas_pkey PRIMARY KEY (ideaid)
);


-- public.linkedin definition

-- Drop table

-- DROP TABLE public.linkedin;

CREATE TABLE public.linkedin (
  post_urn text NOT NULL,
  is_repost bool NULL,
  post_url text NULL,
  time_since_posted text NULL,
  share_urn text NULL,
  text_content text NULL,
  num_shares int4 NULL,
  num_likes int4 NULL,
  num_comments int4 NULL,
  num_impressions int4 NULL,
  can_react bool NULL,
  can_post_comments bool NULL,
  can_share bool NULL,
  allowed_commenters_scope text NULL,
  commenting_disabled bool NULL,
  is_root_share bool NULL,
  share_audience text NULL,
  posted_at_timestamp_ms int8 NULL,
  posted_at_iso text NULL,
  posted_at_derived_ts timestamp NULL,
  author_urn text NULL,
  author_name text NULL,
  author_profile_id text NULL,
  author_type text NULL,
  author_profile_url text NULL,
  author_profile_picture_url text NULL,
  author_followers_count int4 NULL,
  input_url text NULL,
  created_at timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  updated_at timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  CONSTRAINT linkedin_pkey PRIMARY KEY (post_urn)
);


-- public.linkedin_config definition

-- Drop table

-- DROP TABLE public.linkedin_config;

CREATE TABLE public.linkedin_config (
  id serial4 NOT NULL,
  "name" text NULL,
  url text NULL,
  topic text NULL,
  createdat timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  fetch_date timestamp NULL,
  CONSTRAINT linkedin_config_pkey PRIMARY KEY (id)
);


-- public.news definition

-- Drop table

-- DROP TABLE public.news;

CREATE TABLE public.news (
  id serial4 NOT NULL,
  social_media_name text NULL,
  week_year varchar(20) NULL,
  topic varchar(100) NULL,
  keywords text NULL,
  article text NULL,
  "header" varchar(512) NULL,
  sourcelist text NULL,
  created_at timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  CONSTRAINT news_pkey PRIMARY KEY (id),
  CONSTRAINT unique_week_topic UNIQUE (week_year, topic)
);
CREATE INDEX idx_news_lookup ON public.news USING btree (week_year, topic);


-- public.podcasts_config definition

-- Drop table

-- DROP TABLE public.podcasts_config;

CREATE TABLE public.podcasts_config (
  id serial4 NOT NULL,
  "name" text NULL,
  url text NULL,
  topic text NULL,
  createdat timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  fetch_date timestamp NULL,
  CONSTRAINT podcasts_config_pkey PRIMARY KEY (id)
);


-- public.tiktok_config definition

-- Drop table

-- DROP TABLE public.tiktok_config;

CREATE TABLE public.tiktok_config (
  id serial4 NOT NULL,
  search_terms text NULL,
  topic text NULL,
  createdat timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  fetch_date timestamp NULL,
  "name" text NULL,
  CONSTRAINT tiktok_config_pkey PRIMARY KEY (id)
);


-- public.tiktok_videos definition

-- Drop table

-- DROP TABLE public.tiktok_videos;

CREATE TABLE public.tiktok_videos (
  id text NOT NULL,
  video_id text NULL,
  parsed bool DEFAULT false NULL,
  upload_date timestamp NULL,
  img_url text NULL,
  channel_name varchar(255) NULL,
  CONSTRAINT tiktok_videos_pkey PRIMARY KEY (id)
);


-- public.trends definition

-- Drop table

-- DROP TABLE public.trends;

CREATE TABLE public.trends (
  id serial4 NOT NULL,
  cache_type varchar(50) NOT NULL,
  week_key varchar(20) NOT NULL,
  cache_key varchar(100) NOT NULL,
  n_topics int4 NOT NULL,
  max_features int4 NOT NULL,
  results text NOT NULL,
  created_at timestamp NOT NULL,
  CONSTRAINT trends_pkey PRIMARY KEY (id)
);
CREATE INDEX idx_cache_lookup ON public.trends (cache_type,week_key,cache_key);
CREATE INDEX ix_trends_cache_key ON public.trends (cache_key);
CREATE INDEX ix_trends_cache_type ON public.trends (cache_type);
CREATE INDEX ix_trends_week_key ON public.trends (week_key);


-- public.tweets_config definition

-- Drop table

-- DROP TABLE public.tweets_config;

CREATE TABLE public.tweets_config (
  id serial4 NOT NULL,
  tweeter_url text NULL,
  topic text NULL,
  createdat timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  fetch_date timestamp NULL,
  "name" text NULL,
  CONSTRAINT tweets_config_pkey PRIMARY KEY (id)
);


-- public.users definition

-- Drop table

-- DROP TABLE public.users;

CREATE TABLE public.users (
  id serial4 NOT NULL,
  username text NOT NULL,
  "password" text NOT NULL,
  CONSTRAINT users_pkey PRIMARY KEY (id),
  CONSTRAINT users_username_key UNIQUE (username)
);


-- public.weekly_trends_analysis definition

-- Drop table

-- DROP TABLE public.weekly_trends_analysis;

CREATE TABLE public.weekly_trends_analysis (
  id serial4 NOT NULL,
  analysis_run_id varchar(100) NOT NULL,
  created_at timestamp DEFAULT now() NULL,
  week_key varchar(10) NOT NULL,
  week_success bool NOT NULL,
  week_video_count int4 NULL,
  video_id varchar(255) NOT NULL,
  video_url text NULL,
  video_title text NULL,
  video_summary text NULL,
  assigned_topic int4 NOT NULL,
  topic_probability numeric(10, 8) NULL,
  all_topic_probabilities jsonb NULL,
  CONSTRAINT weekly_trends_analysis_pkey PRIMARY KEY (id)
);


-- public.youtube_config definition

-- Drop table

-- DROP TABLE public.youtube_config;

CREATE TABLE public.youtube_config (
  id serial4 NOT NULL,
  search_terms text NULL,
  topic text NULL,
  createdat timestamp DEFAULT CURRENT_TIMESTAMP NULL,
  fetch_date timestamp NULL,
  retrieve bool DEFAULT false NOT NULL,
  author text NULL,
  CONSTRAINT unique_search_terms_key UNIQUE (search_terms),
  CONSTRAINT youtube_config_pkey PRIMARY KEY (id)
);


-- public.youtube_transcriptions_alt definition

-- Drop table

-- DROP TABLE public.youtube_transcriptions_alt;

CREATE TABLE public.youtube_transcriptions_alt (
  id serial4 NOT NULL,
  video_id varchar(255) NULL,
  title varchar(500) NULL,
  transcript text NULL,
  channel_name varchar(255) NULL,
  upload_date timestamp NULL,
  duration int4 NULL,
  view_count int8 NULL,
  like_count int4 NULL,
  comment_count int4 NULL,
  summary text NULL,
  media_type text NULL,
  CONSTRAINT youtube_transcriptions_alt_pkey1 PRIMARY KEY (id),
  CONSTRAINT youtube_transcriptions_alt_video_id_unique UNIQUE (video_id)
);


-- public.youtube_videos definition

-- Drop table

-- DROP TABLE public.youtube_videos;

CREATE TABLE public.youtube_videos (
  videoid text NOT NULL,
  url text NULL,
  parsed bool DEFAULT false NULL,
  createdat timestamp NULL,
  author text NULL,
  CONSTRAINT youtube_videos2_pkey PRIMARY KEY (videoid)
