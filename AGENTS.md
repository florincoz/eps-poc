# EPS repository conventions

- Keep code simple. Use descriptive names for classes and methods.
- Give every service its own folder and a colocated NestJS module. Use the same base name for the folder, `.service.ts` file, and `.module.ts` file. Register the service in its own module and import that module wherever the service is needed.
- Put each interface in its own `interfaces/<name>.interface.ts` file near the code that owns it. Suffix the interface name with `Interface`.
- Put each DTO in its own `dtos/<name>.dto.ts` file in the feature that owns it. Suffix the class name with `Dto`.
