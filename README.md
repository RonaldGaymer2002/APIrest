# ARQUITECTURA DE INTEGRACIÓN WEB3 Y SERVICIOS DE ORQUESTACIÓN DE TOKENS ERC-20 (PRÁCTICA 02)

## 1. Introducción y Resumen de Contingencia (Plan B)
Este repositorio contiene la solución técnica correspondiente a la **Práctica 02**, enfocada en la inyección, simulación e interacción backend con contratos inteligentes ERC-20 (`MockUSDT`). 

Debido a incompatibilidades estrictas de virtualización anidada con Docker en el entorno local, el proyecto implementa un **Plan B de Arquitectura Nativa**. Al ejecutar las herramientas directo sobre el sistema operativo, se eliminó la sobrecarga del hipervisor, logrando latencias de respuesta RPC inferiores a los **40ms** y un canal directo de auditoría determinista en la EVM.

## 2. Repertorio Tecnológico e Infraestructura
* **Runtime de Red Local:** Ganache CLI escuchando de forma nativa en el puerto `8545`.
* **Entorno de Compilación y Despliegue:** Remix IDE conectado mediante *Custom HTTP External Provider*.
* **Capa Backend de Orquestación:** Servidor Express.js programado bajo el estándar ES6 e integrado con **ethers.js (Versión 6)** para la firma criptográfica en el servidor.
* **Cliente de Verificación:** Suite de pruebas Postman (Workspace: `Ecoartec Onboarding`).

## 3. Especificación de Métodos y Cobertura de la API
* `GET /balances/:address` -> Recuperación en tiempo real de saldos ETH y USDT del libro contable.
* `POST /estimate-gas` -> Simulación estocástica pre-transaccional mediante `provider.estimateGas()`.
* `POST /transfer` -> Escritura en el ledger firmada localmente mediante llaves privadas del backend.
* `POST /approve` -> Configuración y mutación del mapa de asignaciones de gasto delegado.
* `GET /allowance` -> Consulta sincrónica de límites de asignación vigentes mediante parámetros de consulta (`Query Params`).