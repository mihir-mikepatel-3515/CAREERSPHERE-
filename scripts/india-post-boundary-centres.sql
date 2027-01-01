-- psql script. Load only the reviewable filtered government GeoJSON CSV.
-- Export CSV from the resulting query, then merge blank coordinates by exact PIN.
begin;
create temporary table boundary_input(postal_code text, geometry text);
\copy boundary_input from '/dev/stdin' csv
with by_code as (
  select postal_code,extensions.st_setsrid(extensions.st_geomfromgeojson(geometry),4326) as area
  from boundary_input
), usable as materialized (
  select postal_code,area from by_code where extensions.st_isvalid(area)
    and not extensions.st_isempty(area)
), points as (
  select postal_code,area,extensions.st_pointonsurface(area) as point from usable
), checked as (
  select postal_code,extensions.st_y(point) as lat,extensions.st_x(point) as lon
  from points where extensions.st_covers(area,point)
)
select postal_code,round(lat::numeric,5) as lat,round(lon::numeric,5) as lon
from checked where lat between 6 and 38 and lon between 67 and 99
order by postal_code;
rollback;
