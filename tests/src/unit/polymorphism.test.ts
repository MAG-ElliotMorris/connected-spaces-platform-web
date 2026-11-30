import { describe, it, expect, beforeAll } from 'vitest';
import { loadCSP } from '../../loadModule';
import type {
  IPolymorphismAbstractBaseTestType,
  PolymorphismDerivedValueTestType,
  PolymorphismMultipleInheritanceTestType,
  MainModule
} from 'connected-spaces-platform-bindings';

describe('Polymorphism', () => {
  let csp: MainModule;

  beforeAll(async () => {
    csp = await loadCSP();
  });

  // Basic tests

  it('Cannot instantiate abstract base class', () => {
    // @ts-expect-error Cannot instantiate abstract class
    expect(() => new csp.IPolymorphismAbstractBaseTestType()).toThrow();
  });

  it('Concrete types created directly have the correct type', () => {
    using base = csp.PolymorphismBaseTestType.create();
    using derived = csp.PolymorphismDerivedValueTestType.create(5);
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    expect(base.type).toBe(csp.PolymorphismTestType.Base);
    expect(derived.type).toBe(csp.PolymorphismTestType.DerivedValue);
    expect(multiple.type).toBe(csp.PolymorphismTestType.DerivedValueName);
  });

  it('Derived class can be passed as base class', () => {
    using derived = csp.PolymorphismDerivedValueTestType.create(5);

    const derivedAsBase: IPolymorphismAbstractBaseTestType = derived;

    expect(derivedAsBase.type).toBe(csp.PolymorphismTestType.DerivedValue);
  });

  // Inheritance tests

  it('Derived class has base and derived members', () => {
    using derived = csp.PolymorphismDerivedValueTestType.create(5);

    expect(derived.type).toBe(csp.PolymorphismTestType.DerivedValue);
    expect(derived.value).toBe(5);

    derived.value = 42;
    expect(derived.value).toBe(42);
  });

  it('Multiple inheritance class has members from all bases', () => {
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    expect(multiple.type).toBe(csp.PolymorphismTestType.DerivedValueName);
    expect(multiple.name).toBe('name');
    // The multiple inheritance type overrides the getter to add 10 to its value
    expect(multiple.value).toBe(15);

    multiple.name = 'renamed';
    expect(multiple.name).toBe('renamed');
  });

  it('Virtual overrides are called through the base class binding', () => {
    using multiple = csp.PolymorphismMultipleInheritanceTestType.create(5, 'name');

    // The multiple inheritance type overrides the getter to add 10 to its value
    expect(multiple.value).toBe(15);

    // Setting goes through the base setter, but the getter is still the override
    multiple.value = 20;
    expect(multiple.value).toBe(30);
  });

  // Returning polymorphic types from C++

  it.each([
    ['Base', 'Base'],
    ['DerivedValue', 'DerivedValue'],
    ['DerivedValueName', 'DerivedValueName']
  ] as const)('Created %s is returned as base class with correct type', (typeName, expectedName) => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType[typeName]);

    expect(created).not.toBeNull();
    expect(created?.type).toBe(csp.PolymorphismTestType[expectedName]);
  });

  it('Created type can be downcast to concrete type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType.DerivedValueName);

    // We need to cast with | null because the creator function returns | null
    const multiple = created as PolymorphismMultipleInheritanceTestType | null;

    expect(multiple).not.toBeNull();
    expect(multiple?.type).toBe(csp.PolymorphismTestType.DerivedValueName);
    expect(multiple?.value).toBe(10); // 0 + 10 from override
    expect(multiple?.name).toBe('');

    multiple!.name = 'changed';
    expect(multiple?.name).toBe('changed');
  });

  it('Downcast to wrong concrete type has undefined derived members', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    using created = helper.createPolymorphismTestType(csp.PolymorphismTestType.Base);

    const wrong = created as PolymorphismDerivedValueTestType | null;

    // Base members still work
    expect(wrong?.type).toBe(csp.PolymorphismTestType.Base);

    // The runtime object is a Base, so derived members do not exist
    expect(wrong?.value).toBeUndefined();
  });

  // C++ owned objects

  it('C++ owned object returned by pointer has correct runtime type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const pointer = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer();

    expect(pointer).not.toBeNull();
    expect(pointer?.type).toBe(csp.PolymorphismTestType.DerivedValueName);

    const multiple = pointer as PolymorphismMultipleInheritanceTestType | null;
    expect(multiple?.value).toBe(110);
    expect(multiple?.name).toBe('CppOwned');
  });

  it('C++ owned object returned by pointer cannot be deleted', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const pointer = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseAsPointer();

    expect(pointer).not.toBeNull();
    expect((pointer as any).delete).toBeUndefined();
    expect((pointer as any).deleteLater).toBeUndefined();
  });

  it('C++ owned object returned by reference has correct runtime type', () => {
    using helper = csp.PolymorphismBindingMechanismsTestType.create();

    const ref = helper.getCppOwnedPolymorphismTestTypeAsAbstractBaseByRef();

    expect(ref.type).toBe(csp.PolymorphismTestType.DerivedValueName);

    const multiple = ref as PolymorphismMultipleInheritanceTestType;
    expect(multiple.value).toBe(110);
    expect(multiple.name).toBe('CppOwned');
  });
});
