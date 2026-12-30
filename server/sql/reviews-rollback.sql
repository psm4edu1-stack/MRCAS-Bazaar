-- Apply after commerce_access, as the schema owner. No login or membership.
BEGIN;
CREATE ROLE bazaar_reviews NOLOGIN;
CREATE ROLE bazaar_review_moderator NOLOGIN;
GRANT USAGE ON SCHEMA bazaar TO bazaar_reviews,bazaar_review_moderator;
CREATE TABLE bazaar.product_reviews(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 shopper text NOT NULL REFERENCES bazaar.shoppers(id),
 product text NOT NULL REFERENCES bazaar.inventory,
 rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body text NOT NULL CHECK(length(body)<=1000),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','hidden')),
 updated timestamptz NOT NULL DEFAULT clock_timestamp(),
 version integer NOT NULL DEFAULT 1,
 UNIQUE(shopper,product));
CREATE TABLE bazaar.review_events(
 review uuid NOT NULL, actor text NOT NULL, decision text NOT NULL,
 reason text NOT NULL, happened timestamptz NOT NULL DEFAULT clock_timestamp());
ALTER TABLE bazaar.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE bazaar.review_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bazaar.product_reviews,bazaar.review_events FROM PUBLIC,anon,authenticated,service_role,bazaar_runtime,bazaar_reviews,bazaar_review_moderator;
CREATE VIEW bazaar.eligible_reviews WITH (security_barrier=true) AS
 SELECT DISTINCT o.shopper,i.product,i.name
 FROM bazaar.cod_orders o CROSS JOIN LATERAL jsonb_array_elements(o.items) j
 JOIN bazaar.inventory i ON i.product=j->>'product'
 WHERE o.shopper=current_setting('bazaar.reviewer',true) AND o.status='Delivered';
CREATE POLICY own_reviews ON bazaar.product_reviews TO bazaar_reviews
 USING(shopper=current_setting('bazaar.reviewer',true))
 WITH CHECK(shopper=current_setting('bazaar.reviewer',true) AND status='pending'
 AND EXISTS(SELECT FROM bazaar.eligible_reviews e WHERE e.product=product_reviews.product));
CREATE FUNCTION bazaar.review_revision() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 NEW.version:=OLD.version+1;
 NEW.updated:=clock_timestamp();
 IF NEW.body IS DISTINCT FROM OLD.body OR NEW.rating<>OLD.rating THEN NEW.status:='pending'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bazaar.review_revision() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER revise BEFORE UPDATE ON bazaar.product_reviews FOR EACH ROW EXECUTE FUNCTION bazaar.review_revision();
CREATE VIEW bazaar.published_reviews WITH (security_barrier=true) AS
 SELECT product,rating,body,updated FROM bazaar.product_reviews WHERE status='published';
CREATE VIEW bazaar.moderation_queue WITH (security_barrier=true) AS
 SELECT r.id,r.product,i.name,r.rating,r.body,r.status,r.updated,r.version,
 left(r.id::text,8) AS reviewer,
 COALESCE((SELECT json_agg(e ORDER BY happened DESC) FROM bazaar.review_events e WHERE e.review=r.id),'[]') history
 FROM bazaar.product_reviews r JOIN bazaar.inventory i ON i.product=r.product;
CREATE FUNCTION bazaar.moderate_review(target uuid, revision integer, actor_id text, decision text, reason text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF decision NOT IN ('published','hidden') OR length(trim(reason)) NOT BETWEEN 3 AND 300 OR length(trim(actor_id))=0 THEN
   RAISE EXCEPTION 'Invalid moderation';
 END IF;
 UPDATE bazaar.product_reviews SET status=decision WHERE id=target AND version=revision AND status<>decision;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO bazaar.review_events(review,actor,decision,reason) VALUES(target,actor_id,decision,reason);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION bazaar.moderate_review(uuid,integer,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON bazaar.eligible_reviews,bazaar.published_reviews,bazaar.moderation_queue FROM PUBLIC,anon,authenticated,service_role,bazaar_runtime;
GRANT SELECT,INSERT(shopper,product,rating,body),UPDATE(rating,body),DELETE ON bazaar.product_reviews TO bazaar_reviews;
GRANT SELECT ON bazaar.eligible_reviews,bazaar.published_reviews TO bazaar_reviews;
GRANT SELECT ON bazaar.moderation_queue TO bazaar_review_moderator;
GRANT EXECUTE ON FUNCTION bazaar.moderate_review(uuid,integer,text,text,text) TO bazaar_review_moderator;
ROLLBACK;
