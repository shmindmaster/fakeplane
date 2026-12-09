# fakeplane (renamed to faultplane)

fakeplane was renamed to **faultplane**. This is the final fakeplane release.

Install faultplane instead:

```sh
npm i faultplane
```

This package depends on `faultplane@^0.2.0`, re-exports its API, and keeps the `fakeplane` command working by running the faultplane CLI with the same arguments. Existing `FAKEPLANE_*` environment variables, the `/_fakeplane` control path and `fakeplane.config.*` files keep working in faultplane.

- Code and docs: https://github.com/shmindmaster/faultplane
- npm: https://www.npmjs.com/package/faultplane

License: Apache-2.0
