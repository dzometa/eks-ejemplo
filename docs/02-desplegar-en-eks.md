# Guía 2 — Construir la imagen y desplegar en EKS

Requisitos previos:
- AWS CLI configurado (`aws configure`).
- `kubectl` y `eksctl` instalados.
- Docker instalado.
- PostgreSQL ya funcionando en el EC2 (ver Guía 1).

Variables de ejemplo (ajústalas):
```bash
export AWS_REGION=us-east-1
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
export ECR_REPO=app-capa
export IMAGE=$ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO:latest
```

## 1. Crear el cluster EKS (si no lo tienes)

**Importante:** créalo en la **misma VPC** donde está el EC2 de PostgreSQL, o en
una VPC con peering, para que la IP privada sea alcanzable.

```bash
eksctl create cluster \
  --name app-capa \
  --region $AWS_REGION \
  --nodes 2 \
  --node-type t3.small
```

`eksctl` configura `kubectl` automáticamente. Verifica:
```bash
kubectl get nodes
```

> Si el cluster ya existe: `aws eks update-kubeconfig --name app-capa --region $AWS_REGION`

## 2. Crear el repositorio ECR y subir la imagen

```bash
# Crear repo (una sola vez)
aws ecr create-repository --repository-name $ECR_REPO --region $AWS_REGION

# Login de Docker contra ECR
aws ecr get-login-password --region $AWS_REGION \
  | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

# Construir y subir (desde la carpeta backend/)
cd backend
docker build -t $ECR_REPO .
docker tag $ECR_REPO:latest $IMAGE
docker push $IMAGE
cd ..
```

## 3. Permitir que los nodos EKS lleguen al EC2

En el Security Group del EC2 de PostgreSQL, permite el puerto **5432** desde el
Security Group de los nodos EKS (ver Guía 1, paso 2). Sin esto, los pods darán
timeout al conectar y el `readinessProbe` (`/readyz`) fallará.

## 4. Configurar los manifiestos

1. **ConfigMap** — edita `k8s/02-configmap.yaml` y pon la **IP privada del EC2** en `DB_HOST`.
2. **Secret** — copia el ejemplo y rellena los valores reales:
   ```bash
   cp k8s/03-secret.example.yaml k8s/03-secret.yaml
   # edita k8s/03-secret.yaml (DB_PASSWORD, JWT_SECRET, ADMIN_*)
   ```
3. **Deployment y Job** — reemplaza `REEMPLAZAR_CON_TU_IMAGEN_ECR:latest` por `$IMAGE`
   en `k8s/04-deployment.yaml` y `k8s/07-initdb-job.yaml`. Rápido con sed:
   ```bash
   sed -i "s|REEMPLAZAR_CON_TU_IMAGEN_ECR:latest|$IMAGE|g" k8s/04-deployment.yaml k8s/07-initdb-job.yaml
   ```

## 5. Aplicar los manifiestos

```bash
kubectl apply -f k8s/01-namespace.yaml
kubectl apply -f k8s/02-configmap.yaml
kubectl apply -f k8s/03-secret.yaml
kubectl apply -f k8s/04-deployment.yaml
kubectl apply -f k8s/05-service.yaml
```

## 6. Inicializar la base de datos (crea tablas + admin)

```bash
kubectl apply -f k8s/07-initdb-job.yaml
kubectl -n app-capa wait --for=condition=complete job/app-capa-initdb --timeout=120s
kubectl -n app-capa logs job/app-capa-initdb
```
Deberías ver: `Esquema listo. Usuario admin: admin@appcapa.com`.

## 7. Comprobar que los pods están sanos

```bash
kubectl -n app-capa get pods
kubectl -n app-capa logs deploy/app-capa-api
```
Los pods deben quedar en `Running` y `READY 1/1`. Si `readiness` falla, casi
siempre es el Security Group (paso 3) o el `DB_HOST` mal puesto.

## 8. Exponer la app con un ALB (Ingress)

El `Ingress` usa el **AWS Load Balancer Controller**. Si no lo tienes instalado:

```bash
# Asociar proveedor OIDC (una vez)
eksctl utils associate-iam-oidc-provider --cluster app-capa --approve

# Instalar el controller (resumen; ver docs oficiales de AWS para la política IAM)
# https://docs.aws.amazon.com/eks/latest/userguide/aws-load-balancer-controller.html
```

Luego:
```bash
kubectl apply -f k8s/06-ingress.yaml
kubectl -n app-capa get ingress app-capa-ingress
```
Espera 1-2 min a que aparezca la URL del ALB en la columna `ADDRESS`. Ábrela en
el navegador: verás la pantalla de login.

> **Atajo sin ALB (para probar rápido):** en lugar del Ingress, expón el Service
> como LoadBalancer clásico:
> ```bash
> kubectl -n app-capa patch svc app-capa-api -p '{"spec":{"type":"LoadBalancer"}}'
> kubectl -n app-capa get svc app-capa-api   # usa el EXTERNAL-IP
> ```

## 9. Entrar

- Abre la URL del ALB / LoadBalancer.
- Login con `ADMIN_EMAIL` / `ADMIN_PASSWORD` (los del Secret).
- Registra clientes: se guardan en el PostgreSQL del EC2.

## Actualizar la app (nueva versión)

```bash
cd backend && docker build -t $IMAGE . && docker push $IMAGE && cd ..
kubectl -n app-capa rollout restart deploy/app-capa-api
```

## Diagnóstico rápido

| Síntoma | Causa probable |
|---|---|
| Pod `Running` pero `0/1 READY` | `/readyz` falla → no conecta a la BD (Security Group / DB_HOST / credenciales) |
| Login da 500 | Tablas no creadas → corre el Job de init-db |
| Login da 401 siempre | Password admin distinta a la del Secret, o admin no creado |
| Ingress sin `ADDRESS` | Falta el AWS Load Balancer Controller |
