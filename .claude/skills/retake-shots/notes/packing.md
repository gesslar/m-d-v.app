# Packing list

Three nights, one bag. See the [route notes](route.md) for **train times**.

- [x] Passport and tickets
- [x] Rain jacket
- [ ] Charger, *the long cable*

| Day | From   | To        | Leaves  |
| --- | ------ | --------- | ------- |
| Fri | Lisbon | Porto     | `09:30` |
| Sun | Porto  | Guimarães | `11:15` |

> The Sunday train has no café car. Bring lunch.

```js
// TODO: check the weight limit again
const total = bag.reduce((sum, item) => sum + item.grams, 0);
if (total > 8000) throw new Error("leave the second book at home");
```

## Before leaving

Water the plants, then lock the back door.
