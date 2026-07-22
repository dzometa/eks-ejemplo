# Guía 1 — Instalar PostgreSQL en una instancia EC2

Objetivo: tener PostgreSQL corriendo en un EC2, con una base de datos `appcapa`
y un usuario `appuser`, accesible desde los pods del cluster EKS.

## 1. Crear la instancia EC2

- AMI: **Ubuntu Server 22.04 LTS** (o Amazon Linux 2023).
- Tipo: `t3.small` es suficiente para empezar.
- **Red: colócala en la MISMA VPC que tu cluster EKS.** Así los pods se conectan
  por IP privada, sin exponer la BD a internet.
- Anota la **IP privada** (algo como `10.0.1.50`). Es la que irá en el ConfigMap.

## 2. Security Group (¡lo más importante para la conexión!)

El Security Group del EC2 debe permitir el puerto **5432** desde los nodos del EKS.

Opción recomendada (por Security Group, no por IP):
- Regla de entrada: `PostgreSQL (5432)` · Origen = **el Security Group de los nodos EKS**.

Alternativa más laxa (solo para pruebas): permitir 5432 desde el rango CIDR de la VPC
(p. ej. `10.0.0.0/16`). Evita abrir 5432 a `0.0.0.0/0`.

## 3. Instalar PostgreSQL

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql
```

## 4. Crear base de datos y usuario

```bash
sudo -u postgres psql
```

Dentro de `psql`:

```sql
CREATE DATABASE appcapa;
CREATE USER appuser WITH PASSWORD 'cambia_esta_password';
GRANT ALL PRIVILEGES ON DATABASE appcapa TO appuser;
\c appcapa
GRANT ALL ON SCHEMA public TO appuser;
\q
```

## 5. Permitir conexiones remotas (desde los pods)

Por defecto PostgreSQL solo escucha en localhost. Hay que cambiar dos archivos
(la ruta lleva la versión, p. ej. `14`):

**`/etc/postgresql/14/main/postgresql.conf`**
```conf
listen_addresses = '*'
```

**`/etc/postgresql/14/main/pg_hba.conf`** — añade al final (ajusta el CIDR a tu VPC):
```conf
# Permitir a los pods del EKS (rango de la VPC) con password
host    appcapa    appuser    10.0.0.0/16    scram-sha-256
```

Reinicia:
```bash
sudo systemctl restart postgresql
```

## 6. Cargar el esquema

Puedes crear las tablas de dos formas:

**a) Con el SQL directo** (copia `db/init.sql` al EC2):
```bash
psql -U appuser -d appcapa -h localhost -f init.sql
```

**b) Desde la app** (crea también el usuario admin con contraseña hasheada) —
esto se hace mejor con el Job de Kubernetes (`k8s/07-initdb-job.yaml`) una vez
desplegada la imagen. Ver la Guía 2.

## 7. Probar la conexión desde otra máquina de la VPC

```bash
psql "host=10.0.1.50 port=5432 dbname=appcapa user=appuser password=cambia_esta_password"
```

Si conecta, ya puedes pasar a desplegar la app en EKS.

## Notas de producción

- Considera **Amazon RDS** en vez de PostgreSQL autogestionado en EC2: te ahorra
  backups, parches y alta disponibilidad. El código no cambia, solo el `DB_HOST`.
- Habilita **backups** (`pg_dump` por cron o snapshots del volumen EBS).
- Usa SSL: activa `ssl = on` en `postgresql.conf` y pon `DB_SSL=true` en el ConfigMap.
