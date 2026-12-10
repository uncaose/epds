# Reading the requirements traceability matrix in code: Java/Spring, Rust, TypeScript, JavaScript, Go

Position: plan -> **requirements traceability matrix (RTM)** -> build (6 -> 1, test first) -> verify. This guide sits beside the RTM definition (`docs/policies/wbs-first-planning.md`).

**Conclusion.**
1. The RTM is one table; each row is one trace path through six language-neutral levels, which are its columns in this order: `requirement` -> `domain` -> `layer` -> `allocation` -> `module` -> `function`. Programming languages name only some of them.
2. Level 5 *module* is the implementation unit = Java module (JPMS) / Rust crate / Go module / TS-JS workspace package. A Java package, Rust `mod`, Go package or a TS/JS file sits **inside** it and is not an RTM level.
3. Level 6 *function* = a method or function in exactly one home module. Other modules reuse it by reference (import / use / dependency / injection), never by copying.
4. The word "module" collides: in TS/JS a module is one file, in Rust a `mod` is a scope inside a crate. Read RTM "module" as the Java module / Rust crate / Go module sense.

## 1. Mapping matrix

Legend for the last column: **V** = wording checked in the official source (section 4); **C** = common convention, no language construct.

| RTM level / concern | Java + Spring | Rust | TypeScript | JavaScript | Go | Basis |
|---|---|---|---|---|---|---|
| 1 requirement(feature) | acceptance test (e.g. Spring Boot test) | integration test in `tests/` | end-to-end / acceptance test | end-to-end / acceptance test | test in `_test.go` | C (requirement = ISO/IEC/IEEE 29148) |
| 2 domain | package-by-feature folder (`com.x.billing`) | group of crates or top `mod` per business area | feature folder | feature folder | package directories per business area | C |
| 3 layer | `@Controller` / `@Service` / `@Repository` (presentation / service / persistence) | crate or `mod` per layer | folder per layer | folder per layer | package per layer (`internal/...`) | V Spring; C others |
| 4 allocation (core, optional-module, shared, app, server, tool, docs) | Gradle multi-project: root + subprojects; Maven modules | Cargo workspace members | npm workspaces | npm workspaces | modules in one `go.work` | V Gradle, Cargo, npm; C Maven, go.work |
| **5 module** (implementation unit, one home per function) | JPMS module: cohesive packages with `exports` / `requires` | **crate**: unit of compilation, linking, versioning, distribution | workspace package (npm package) | workspace package (npm package) | **module**: packages released, versioned, distributed together | V JLS, Rust Ref, Go ref |
| inside a module (not a level) | package (members = classes, interfaces) | `mod` tree; every source file is a module | file module (own scope) | file module (`export` / `import`) | package = source files in one directory compiled together | V all |
| type (not a level) | class / interface | struct, enum / trait | class / interface / type | class | struct / interface | C |
| **6 function** | method (`static` if no state) | `fn`, or method in `impl` | exported function / method | exported function / method | `func`; a method is a function with a receiver | V Go; C others |
| public surface | `exports` + `public` | `pub` | `export` | `export` | identifier starting with an upper-case letter | V JLS, MDN, Go spec |
| reuse (never copy) | `requires` + `import`; Spring dependency injection | `use` + Cargo dependency | `import` | `import` | `import` | V MDN, Go spec |
| extension (port / adapter) | `interface` + `implements` | `trait` + `impl` | `interface` + `implements` (structural) | duck typing | interface = type set, satisfied implicitly | V Go; C others |
| optional-module (present or absent at build/run) | `ServiceLoader` (service + providers, `provides` / `uses`); Spring Boot `@ConditionalOnClass` | Cargo features (conditional compilation, optional dependencies) | dynamic `import()` | dynamic `import()` | build constraints (`//go:build`) | V all |

## 2. Class view (how to think about it)

```
module (crate / JPMS module / Go module)        <- RTM level 5, one home
  package / mod / file                          <- inside, not a level
    type (class, struct, trait, interface)      <- inside, not a level
      method / function                         <- RTM level 6
```

- module ~ a namespace (or a static class); function ~ a method.
- Reuse = reference (import / use / requires / injection). A copied function = two homes = a defect.
- Extension = interface or trait plus an implementation in another module (port / adapter), not inheritance from a copied class.
- optional-module = a provider found at build or run time; the core must build and run without it.

## 3. Name collisions to watch

| Word | RTM meaning | Other meaning |
|---|---|---|
| module | level 5 implementation unit | TS/JS: one file; Rust `mod`: scope inside a crate |
| package | not a level (inside a module) | Rust/Cargo package: holds crates (bigger than one crate); npm package: our level 5 |
| workspace | allocation grouping | Cargo / npm: a set of packages managed together |

## 4. Sources (opened and checked 2026-12-10; paraphrased)

| Claim | Source |
|---|---|
| Java package members = classes, interfaces; module = packages with exports / requires | Java Language Specification SE 21, ch. 7 |
| Spring stereotypes for presentation / service / persistence layers | Spring Framework reference, classpath scanning and managed components |
| ServiceLoader: service, provider, `provides` / `uses`, `META-INF/services` | Java SE 21 API, `java.util.ServiceLoader` |
| `@ConditionalOnClass` includes configuration when a class is present | Spring Boot reference, developing auto-configuration |
| Gradle multi-project = root project + subprojects | Gradle user guide, multi-project builds |
| crate = unit of compilation and linking, versioning, distribution; contains a module tree; each file is a module | The Rust Reference, crates and source files |
| Cargo workspace = packages managed together | The Cargo Book, workspaces |
| Cargo features = conditional compilation and optional dependencies | The Cargo Book, features |
| Go module = packages released, versioned, distributed together; package = files in one directory compiled together | Go Modules Reference, introduction |
| package built from source files sharing declarations; method = function with a receiver; interface = type set; exported = upper-case first letter | The Go Programming Language Specification |
| build constraint = condition for including a file in a package | `cmd/go` documentation, build constraints |
| JS modules = units of code imported when needed; `export` / `import` | MDN, JavaScript modules guide |
| dynamic `import()` loads a module when needed | MDN, `import()` reference |
| each file in a module system is a module with its own scope | TypeScript handbook, modules theory |
| npm workspaces = several local packages under one root | npm docs, workspaces |

Not checked: Maven multi-module wording, `go.work` wording, TypeScript `implements` page.

URLs: docs.oracle.com/javase/specs/jls/se21/html/jls-7.html · docs.spring.io/spring-framework/reference/core/beans/classpath-scanning.html · docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ServiceLoader.html · docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html · docs.gradle.org/current/userguide/multi_project_builds.html · doc.rust-lang.org/reference/crates-and-source-files.html · doc.rust-lang.org/cargo/reference/workspaces.html · doc.rust-lang.org/cargo/reference/features.html · go.dev/ref/mod · go.dev/ref/spec · pkg.go.dev/cmd/go · developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules · developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import · typescriptlang.org/docs/handbook/modules/theory.html · docs.npmjs.com/cli/v10/using-npm/workspaces
