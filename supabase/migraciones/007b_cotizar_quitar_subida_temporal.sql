-- 007b · Se quita la subida temporal apenas se suben las 7 fotos nuevas de la lista para cotizar.
drop policy if exists "propuestas: subida temporal cotizar 007" on storage.objects;
